/**
 * Application-level Sliding-Window Rate Limiter for AI Operations
 * Protects OpenRouter free quotas and prevents accidental loops.
 */

interface RateLimitRecord {
  timestamps: number[];
}

export class RateLimiter {
  private requests = new Map<string, RateLimitRecord>();
  private readonly maxRequestsPerWindow: number;
  private readonly windowMs: number;

  constructor(maxRequests: number = 25, windowMinutes: number = 1) {
    this.maxRequestsPerWindow = maxRequests;
    this.windowMs = windowMinutes * 60 * 1000;
  }

  /**
   * Checks if a request key (IP, user, or analysis ID) has exceeded limits.
   * Returns { allowed: true } or { allowed: false, message: string, retryAfterSeconds: number }
   */
  check(key: string): { allowed: boolean; message?: string; retryAfterSeconds?: number } {
    const now = Date.now();
    const cleanKey = key || 'anonymous_user';

    let record = this.requests.get(cleanKey);
    if (!record) {
      record = { timestamps: [] };
      this.requests.set(cleanKey, record);
    }

    // Filter out timestamps outside the sliding window
    record.timestamps = record.timestamps.filter((ts) => now - ts < this.windowMs);

    if (record.timestamps.length >= this.maxRequestsPerWindow) {
      const oldest = record.timestamps[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      return {
        allowed: false,
        message: "You've reached the analysis limit for now. Please try again shortly.",
        retryAfterSeconds,
      };
    }

    // Record this request
    record.timestamps.push(now);
    return { allowed: true };
  }

  /**
   * Acquires a slot or throws an error if rate limit exceeded
   */
  async acquire(timeoutMs: number = 10000, key: string = 'global'): Promise<void> {
    const status = this.check(key);
    if (!status.allowed) {
      throw new Error(status.message || 'AI request rate limit reached. Please wait a moment.');
    }
  }

  /**
   * Resets rate limit for a specific key
   */
  reset(key: string): void {
    this.requests.delete(key);
  }
}

// Global default rate limiter: 30 requests per minute per IP/analysis
export const globalAIRateLimiter = new RateLimiter(30, 1);
