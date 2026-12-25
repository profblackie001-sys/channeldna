import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { ApiKeyRecord, ApiUsageLog } from './mcpTypes';
import { checkAndConsumeCredit, getUserSubscription } from './billingEngine';
import { DurableMap, loadPersistedValue, persistValue, registerHydrator } from './durableStore';
import { setMeterUser } from './measurement';

interface StoredApiKeyRecord extends ApiKeyRecord {
  rawSecretHash: string;
  ownerEmail: string;
}

/**
 * API Key Store & Rate Limiter
 * Keys are strictly owner-scoped and bound to an active Creator or Pro subscription.
 * Only the SHA-256 hash of each key is stored (never the raw key), and the
 * store is write-through durable when Firestore persistence is configured.
 * Per-minute rate-limit windows stay in memory: they reset within 60s anyway.
 */
class ApiKeyManager {
  private keys = new DurableMap<StoredApiKeyRecord>('server_api_keys');
  private rateLimits: Map<string, { count: number; windowStart: number }> = new Map();
  private usageLogs: (ApiUsageLog & { ownerEmail?: string })[] = [];
  private readonly MAX_LOGS = 100;

  constructor() {
    registerHydrator(async () => {
      const stored = await loadPersistedValue('server_api_usage_logs', 'recent');
      if (Array.isArray(stored)) {
        this.usageLogs = stored.slice(0, this.MAX_LOGS) as typeof this.usageLogs;
      }
    });
  }

  private hashKey(secret: string): string {
    return crypto.createHash('sha256').update(secret).digest('hex');
  }

  public createKeyDirectly(
    rawKey: string,
    name: string,
    scope: 'full_access' | 'read_only' | 'mcp_integration' = 'full_access',
    rateLimitPerMinute: number = 60,
    ownerEmail: string
  ): ApiKeyRecord {
    const keyId = 'key_' + crypto.randomBytes(6).toString('hex');
    const prefix = rawKey.substring(0, 16) + '...';
    const rawSecretHash = this.hashKey(rawKey);
    const normalizedOwner = ownerEmail.toLowerCase().trim();

    const record: StoredApiKeyRecord = {
      keyId,
      keyPrefix: prefix,
      rawSecretHash,
      ownerEmail: normalizedOwner,
      name,
      scope,
      createdAt: new Date().toISOString(),
      rateLimitPerMinute: Math.min(120, Math.max(5, Math.round(rateLimitPerMinute || 60))),
      isActive: true,
    };

    this.keys.set(rawSecretHash, record);
    return {
      keyId: record.keyId,
      keyPrefix: record.keyPrefix,
      name: record.name,
      scope: record.scope,
      createdAt: record.createdAt,
      rateLimitPerMinute: record.rateLimitPerMinute,
      isActive: record.isActive,
    };
  }

  public generateNewKey(
    name: string,
    scope: 'full_access' | 'read_only' | 'mcp_integration' = 'full_access',
    rateLimitPerMinute: number = 60,
    ownerEmail: string
  ): { apiKey: string; record: ApiKeyRecord } {
    const rawKey = `tr_live_${crypto.randomBytes(24).toString('hex')}`;
    const record = this.createKeyDirectly(rawKey, name, scope, rateLimitPerMinute, ownerEmail);
    return { apiKey: rawKey, record };
  }

  public listKeys(ownerEmail: string): ApiKeyRecord[] {
    const normalizedOwner = ownerEmail.toLowerCase().trim();
    return Array.from(this.keys.values())
      .filter((k) => k.ownerEmail === normalizedOwner)
      .map((k) => ({
        keyId: k.keyId,
        keyPrefix: k.keyPrefix,
        name: k.name,
        scope: k.scope,
        createdAt: k.createdAt,
        lastUsedAt: k.lastUsedAt,
        rateLimitPerMinute: k.rateLimitPerMinute,
        isActive: k.isActive,
      }));
  }

  public revokeKey(keyId: string, ownerEmail: string): boolean {
    const normalizedOwner = ownerEmail.toLowerCase().trim();
    for (const [, record] of this.keys.entries()) {
      if (record.keyId === keyId && record.ownerEmail === normalizedOwner) {
        record.isActive = false;
        this.keys.set(record.rawSecretHash, record);
        return true;
      }
    }
    return false;
  }

  public deleteKey(keyId: string, ownerEmail: string): boolean {
    const normalizedOwner = ownerEmail.toLowerCase().trim();
    for (const [hash, record] of this.keys.entries()) {
      if (record.keyId === keyId && record.ownerEmail === normalizedOwner) {
        this.keys.delete(hash);
        return true;
      }
    }
    return false;
  }

  public validateKey(rawKey: string): {
    valid: boolean;
    record?: ApiKeyRecord;
    ownerEmail?: string;
    error?: string;
  } {
    if (!rawKey || typeof rawKey !== 'string') {
      return { valid: false, error: 'Missing API Key' };
    }

    const hash = this.hashKey(rawKey.trim());
    const record = this.keys.get(hash);

    if (!record) {
      return { valid: false, error: 'Invalid API Key' };
    }

    if (!record.isActive) {
      return { valid: false, error: 'API Key has been revoked or deactivated' };
    }

    // Rate Limit Check (60-second sliding window)
    const now = Date.now();
    const rateEntry = this.rateLimits.get(record.keyId) || { count: 0, windowStart: now };

    if (now - rateEntry.windowStart > 60000) {
      rateEntry.count = 1;
      rateEntry.windowStart = now;
    } else {
      rateEntry.count++;
      if (rateEntry.count > record.rateLimitPerMinute) {
        return {
          valid: false,
          error: `Rate limit exceeded. Max ${record.rateLimitPerMinute} requests per minute.`,
        };
      }
    }
    this.rateLimits.set(record.keyId, rateEntry);

    const previousLastUsed = record.lastUsedAt ? Date.parse(record.lastUsedAt) : 0;
    record.lastUsedAt = new Date().toISOString();
    // Persist at most every 5 minutes per key to avoid a Firestore write
    // on every API call just to update lastUsedAt.
    if (Date.now() - previousLastUsed > 5 * 60 * 1000) {
      this.keys.set(record.rawSecretHash, record);
    }

    return {
      valid: true,
      ownerEmail: record.ownerEmail,
      record: {
        keyId: record.keyId,
        keyPrefix: record.keyPrefix,
        name: record.name,
        scope: record.scope,
        createdAt: record.createdAt,
        lastUsedAt: record.lastUsedAt,
        rateLimitPerMinute: record.rateLimitPerMinute,
        isActive: record.isActive,
      },
    };
  }

  public logUsage(log: Omit<ApiUsageLog, 'id'>, ownerEmail?: string) {
    const entry = {
      id: 'log_' + crypto.randomBytes(4).toString('hex'),
      ...log,
      ownerEmail: ownerEmail?.toLowerCase().trim(),
    };
    this.usageLogs.unshift(entry);
    if (this.usageLogs.length > this.MAX_LOGS) {
      this.usageLogs.pop();
    }
    persistValue('server_api_usage_logs', 'recent', this.usageLogs);
  }

  public getUsageLogs(ownerEmail?: string): ApiUsageLog[] {
    const normalizedOwner = ownerEmail?.toLowerCase().trim();
    const filtered = normalizedOwner
      ? this.usageLogs.filter((l) => l.ownerEmail === normalizedOwner)
      : this.usageLogs;
    return filtered.map(({ ownerEmail: _ignored, ...rest }) => rest);
  }
}

export const apiKeyManager = new ApiKeyManager();

/**
 * Express Middleware to require a valid, paid-tier ChannelDNA API key via:
 * 1. Authorization: Bearer <key>
 * 2. x-api-key: <key>
 * 3. Query string ?api_key=<key>
 */
export function requireApiKey(
  allowedScopes: string[] = ['full_access', 'read_only', 'mcp_integration']
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    let authKey = '';

    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      authKey = authHeader.substring(7);
    } else if (req.headers['x-api-key']) {
      authKey = String(req.headers['x-api-key']);
    } else if (req.query.api_key) {
      authKey = String(req.query.api_key);
    }

    if (!authKey) {
      return res.status(401).json({
        error: 'Unauthorized',
        message:
          'Missing required API key. Provide via Authorization header (Bearer tr_live_...), x-api-key header, or api_key query param.',
        docs: '/api/v1/openapi.json',
      });
    }

    const check = apiKeyManager.validateKey(authKey);
    if (!check.valid || !check.record || !check.ownerEmail) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: check.error || 'Invalid API key',
      });
    }

    if (!allowedScopes.includes(check.record.scope) && check.record.scope !== 'full_access') {
      return res.status(403).json({
        error: 'Forbidden',
        message: `API Key does not have sufficient scope. Required: ${allowedScopes.join(', ')}. Current: ${check.record.scope}`,
      });
    }

    // Enforce Creator/Pro subscription & monthly API call quota on the key owner
    const sub = getUserSubscription(check.ownerEmail);
    const apiQuota = checkAndConsumeCredit('api', check.ownerEmail, 1);
    if (!apiQuota.allowed) {
      return res.status(402).json({
        error: 'Payment Required',
        message: apiQuota.reason || 'Active Creator or Pro subscription required for API access.',
        currentTier: sub.tier,
      });
    }

    (req as any).apiKeyRecord = check.record;
    (req as any).apiKeyOwnerEmail = check.ownerEmail;
    setMeterUser(check.ownerEmail);

    res.on('finish', () => {
      apiKeyManager.logUsage(
        {
          keyPrefix: check.record?.keyPrefix || 'unknown',
          endpoint: req.originalUrl || req.url,
          method: req.method,
          statusCode: res.statusCode,
          responseTimeMs: Date.now() - startTime,
          timestamp: new Date().toISOString(),
          ip: req.ip || String(req.headers['x-forwarded-for'] || ''),
        },
        check.ownerEmail
      );
    });

    next();
  };
}
