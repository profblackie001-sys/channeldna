import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';

let cachedFirebaseConfig: Record<string, any> | null = null;

function getFirebaseConfig(): Record<string, any> | null {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      cachedFirebaseConfig = parsed;
      return cachedFirebaseConfig;
    }
  } catch {
    // Fallback to env var if config file is unavailable
  }
  return null;
}

function getFirebaseAuthDomain(): string {
  const cfg = getFirebaseConfig();
  if (cfg?.authDomain && typeof cfg.authDomain === 'string') {
    return cfg.authDomain.trim();
  }
  if (cfg?.projectId && typeof cfg.projectId === 'string') {
    return `${cfg.projectId.trim()}.firebaseapp.com`;
  }
  const envDomain = process.env.FIREBASE_AUTH_DOMAIN?.trim();
  if (envDomain) return envDomain;
  return '';
}

const SKIPPED_RESPONSE_HEADERS = new Set([
  'transfer-encoding',
  'connection',
  'keep-alive',
  'content-encoding',
  'content-length',
  'strict-transport-security',
]);

async function readRawRequestBody(req: Request): Promise<Buffer | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/**
 * Mounts a same-origin reverse proxy for Firebase Auth handler paths
 * (`/__/auth/*` and `/__/firebase/init.json`) so mobile browsers (iOS Chrome/Safari)
 * can complete Google `signInWithRedirect` in the same tab without popup blockers
 * or third-party storage partitioning failures.
 *
 * Must be registered BEFORE `express.json()` so raw request bodies pass through intact.
 */
export function mountFirebaseAuthProxy(app: Express) {
  const handleProxy = async (req: Request, res: Response) => {
    const authDomain = getFirebaseAuthDomain();
    if (!authDomain) {
      return res.status(500).send('Firebase authDomain is not configured.');
    }

    const upstreamUrl = `https://${authDomain}${req.originalUrl}`;

    const forwardHeaders: Record<string, string> = {
      host: authDomain,
    };
    const allowedIncomingHeaders = [
      'accept',
      'accept-language',
      'content-type',
      'cookie',
      'user-agent',
      'referer',
      'origin',
    ];
    for (const key of allowedIncomingHeaders) {
      const value = req.headers[key];
      if (typeof value === 'string' && value.length > 0) {
        forwardHeaders[key] = value;
      } else if (Array.isArray(value) && value.length > 0) {
        forwardHeaders[key] = value.join(', ');
      }
    }

    try {
      const rawBody = await readRawRequestBody(req);
      const upstreamRes = await fetch(upstreamUrl, {
        method: req.method,
        headers: forwardHeaders,
        body: rawBody && rawBody.length > 0 ? new Uint8Array(rawBody) : undefined,
        redirect: 'manual',
      });

      res.status(upstreamRes.status);

      // Copy Set-Cookie headers cleanly, stripping upstream Domain so cookies bind to the app host
      const setCookies =
        typeof (upstreamRes.headers as any).getSetCookie === 'function'
          ? ((upstreamRes.headers as any).getSetCookie() as string[])
          : [];
      if (setCookies.length > 0) {
        const rewrittenCookies = setCookies.map((cookie) =>
          cookie.replace(/;\s*Domain=[^;]+/gi, '')
        );
        res.setHeader('set-cookie', rewrittenCookies);
      }

      upstreamRes.headers.forEach((value, key) => {
        const lower = key.toLowerCase();
        if (lower === 'set-cookie' || SKIPPED_RESPONSE_HEADERS.has(lower)) {
          return;
        }
        res.setHeader(key, value);
      });

      const arrayBuf = await upstreamRes.arrayBuffer();
      return res.send(Buffer.from(arrayBuf));
    } catch (err: any) {
      console.error('[Firebase Auth Proxy Error]:', err?.message || err);
      return res.status(502).send('Unable to reach Firebase Authentication service.');
    }
  };

  // Serve /__/firebase/init.json directly from local Firebase config with the current host as authDomain
  app.get('/__/firebase/init.json', (req: Request, res: Response) => {
    const cfg = getFirebaseConfig();
    if (!cfg) {
      return res.status(500).json({ error: 'Firebase configuration is unavailable.' });
    }
    const requestHost = req.get('host');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.json({
      apiKey: cfg.apiKey,
      appId: cfg.appId,
      authDomain: requestHost || cfg.authDomain,
      messagingSenderId: cfg.messagingSenderId,
      projectId: cfg.projectId,
      storageBucket: cfg.storageBucket,
    });
  });

  app.all('/__/auth/*', handleProxy);
  app.all('/__/auth', handleProxy);
}
