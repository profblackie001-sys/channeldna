import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { ApiKeyRecord, ApiUsageLog } from './mcpTypes';

/**
 * In-memory API Key Store & Rate Limiter
 * Supports secure creation, revocation, usage auditing, and sliding window rate limits.
 */
class ApiKeyManager {
  private keys: Map<string, ApiKeyRecord & { rawSecretHash: string }> = new Map();
  private rateLimits: Map<string, { count: number; windowStart: number }> = new Map();
  private usageLogs: ApiUsageLog[] = [];
  private readonly MAX_LOGS = 100;

  constructor() {
    // Generate default local demo development key if none exists
    const defaultDevKey = "tr_live_dev_preview_token_channeldna_2026";
    this.createKeyDirectly(defaultDevKey, "Default Studio / MCP Integration Key", "full_access", 120);
  }

  private hashKey(secret: string): string {
    return crypto.createHash('sha256').update(secret).digest('hex');
  }

  public createKeyDirectly(
    rawKey: string,
    name: string,
    scope: 'full_access' | 'read_only' | 'mcp_integration' = 'full_access',
    rateLimitPerMinute: number = 60
  ): ApiKeyRecord {
    const keyId = 'key_' + crypto.randomBytes(6).toString('hex');
    const prefix = rawKey.substring(0, 16) + '...';
    const rawSecretHash = this.hashKey(rawKey);

    const record: ApiKeyRecord & { rawSecretHash: string } = {
      keyId,
      keyPrefix: prefix,
      rawSecretHash,
      name,
      scope,
      createdAt: new Date().toISOString(),
      rateLimitPerMinute,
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
    rateLimitPerMinute: number = 60
  ): { apiKey: string; record: ApiKeyRecord } {
    const rawKey = `tr_live_${crypto.randomBytes(24).toString('hex')}`;
    const record = this.createKeyDirectly(rawKey, name, scope, rateLimitPerMinute);
    return { apiKey: rawKey, record };
  }

  public listKeys(): ApiKeyRecord[] {
    return Array.from(this.keys.values()).map(k => ({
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

  public revokeKey(keyId: string): boolean {
    for (const [hash, record] of this.keys.entries()) {
      if (record.keyId === keyId) {
        record.isActive = false;
        return true;
      }
    }
    return false;
  }

  public deleteKey(keyId: string): boolean {
    for (const [hash, record] of this.keys.entries()) {
      if (record.keyId === keyId) {
        this.keys.delete(hash);
        return true;
      }
    }
    return false;
  }

  public validateKey(rawKey: string): { valid: boolean; record?: ApiKeyRecord; error?: string } {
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
        return { valid: false, error: `Rate limit exceeded. Max ${record.rateLimitPerMinute} requests per minute.` };
      }
    }
    this.rateLimits.set(record.keyId, rateEntry);

    // Update lastUsed
    record.lastUsedAt = new Date().toISOString();

    return { valid: true, record };
  }

  public logUsage(log: Omit<ApiUsageLog, 'id'>) {
    const entry: ApiUsageLog = {
      id: 'log_' + crypto.randomBytes(4).toString('hex'),
      ...log,
    };
    this.usageLogs.unshift(entry);
    if (this.usageLogs.length > this.MAX_LOGS) {
      this.usageLogs.pop();
    }
  }

  public getUsageLogs(): ApiUsageLog[] {
    return this.usageLogs;
  }
}

export const apiKeyManager = new ApiKeyManager();

/**
 * Express Middleware to require TubeReverse API key via:
 * 1. Authorization: Bearer <key>
 * 2. x-api-key: <key>
 * 3. Query string ?api_key=<key>
 */
export function requireApiKey(allowedScopes: string[] = ['full_access', 'read_only', 'mcp_integration']) {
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

    // Allow internal browser same-origin dashboard bypass when called from UI directly if preferred,
    // or validate token if present
    const isUiOrigin = req.headers['sec-fetch-site'] === 'same-origin' || !authKey && req.path.startsWith('/api/v1/meta');

    if (!authKey) {
      // If endpoint strictly requires key:
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Missing required API key. Provide via Authorization header (Bearer tr_live_...), x-api-key header, or api_key query param.',
        docs: '/api/v1/openapi.json',
      });
    }

    const check = apiKeyManager.validateKey(authKey);
    if (!check.valid || !check.record) {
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

    // Attach to request
    (req as any).apiKeyRecord = check.record;

    res.on('finish', () => {
      apiKeyManager.logUsage({
        keyPrefix: check.record?.keyPrefix || 'unknown',
        endpoint: req.originalUrl || req.url,
        method: req.method,
        statusCode: res.statusCode,
        responseTimeMs: Date.now() - startTime,
        timestamp: new Date().toISOString(),
        ip: req.ip || String(req.headers['x-forwarded-for'] || ''),
      });
    });

    next();
  };
}
