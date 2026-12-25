import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import { getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { setMeterUser, noteAuthenticatedUser } from './measurement';

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

declare global {
  namespace Express {
    interface Request {
      firebaseUser?: VerifiedFirebaseUser;
    }
  }
}

let cachedProjectId: string | null = null;

function getFirebaseProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed?.projectId && parsed.projectId !== 'remixed-project-id') {
      cachedProjectId = String(parsed.projectId);
      return cachedProjectId;
    }
  } catch {
    // ignore missing/malformed config
  }
  return '';
}

function getAdminAuthApp(): App | null {
  const projectId = getFirebaseProjectId();
  if (!projectId) return null;
  // Persistence initialises a named app ('channeldna-persistence') at startup,
  // so getApps() can be non-empty while no default app exists. Calling
  // getApp() then throws and every authenticated request 401s (sign-in loop).
  const existing = getApps().find((a) => a.name === 'channeldna-auth');
  if (existing) return existing;
  return initializeApp({ projectId }, 'channeldna-auth');
}

export async function verifyBearerIdToken(authHeader?: string): Promise<VerifiedFirebaseUser | null> {
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  if (!token) return null;

  const adminApp = getAdminAuthApp();
  if (!adminApp) return null;

  // Uses verifyIdToken(token) without checkRevoked so no IAM roles are required
  const decoded = await getAuth(adminApp).verifyIdToken(token);
  if (!decoded?.uid || !decoded?.email || decoded.email_verified !== true) {
    return null;
  }

  return {
    uid: decoded.uid,
    email: decoded.email.toLowerCase(),
    emailVerified: Boolean(decoded.email_verified),
    name: typeof decoded.name === 'string' ? decoded.name : undefined,
  };
}

export async function requireFirebaseAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const verified = await verifyBearerIdToken(req.headers.authorization);
    if (!verified) {
      return res.status(401).json({
        error: 'Authentication required. Please sign in with a verified Google account.',
        requiresAuth: true,
      });
    }
    req.firebaseUser = verified;
    setMeterUser(verified.email);
    noteAuthenticatedUser(verified.email);
    return next();
  } catch (err: any) {
    return res.status(401).json({
      error: 'Session expired or invalid authentication token. Please sign in again.',
      requiresAuth: true,
    });
  }
}
