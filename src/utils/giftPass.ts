export const SUPER_ADMIN_EMAIL = 'profblackie001@gmail.com';

export type GiftTier = 'creator' | 'pro';
export type GiftDuration = '7d' | '30d' | 'lifetime';

export interface SignedGiftPass {
  passKey: string;
  passId: string;
  recipientEmail: string;
  tier: GiftTier;
  duration: GiftDuration;
  expiresAtIso: string; // "" for lifetime, ISO-8601 string for timed passes
  signature: string;
  note?: string;
}

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.toLowerCase().trim() === SUPER_ADMIN_EMAIL;
}

/**
 * Deterministic Firestore document ID for a recipient's gift pass.
 * Strictly satisfies Firestore isValidId() regex ^[a-zA-Z0-9_-]+$ (1..128 chars).
 */
export function emailToGiftPassDocId(email: string): string {
  const normalized = (email || '').toLowerCase().trim();
  const sanitized = normalized
    .replace(/@/g, '_at_')
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `gp_${sanitized || 'user'}`.slice(0, 128);
}

export function isGiftPassExpired(pass: Pick<SignedGiftPass, 'duration' | 'expiresAtIso'>): boolean {
  if (pass.duration === 'lifetime' || !pass.expiresAtIso) {
    return false;
  }
  const ts = Date.parse(pass.expiresAtIso);
  if (!Number.isFinite(ts)) return true;
  return ts <= Date.now();
}

export function formatGiftExpiryLabel(expiresAtIso: string, duration: GiftDuration): string {
  if (duration === 'lifetime' || !expiresAtIso) {
    return 'Lifetime (Never expires)';
  }
  const ts = Date.parse(expiresAtIso);
  if (!Number.isFinite(ts)) return 'Expired';
  const diffMs = ts - Date.now();
  const dateLabel = new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  if (diffMs <= 0) {
    return `Expired ${dateLabel}`;
  }
  const daysLeft = Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  return `Expires ${dateLabel} (${daysLeft}d left)`;
}
