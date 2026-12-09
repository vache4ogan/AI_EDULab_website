import crypto from "crypto";

interface RateRecord {
  count: number;
  windowStart: number;
}

const rateLimitStore = new Map<string, RateRecord>();
const recentSubmissionHashes = new Map<string, number>();

const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_WINDOW = 15;
const DUPLICATE_COOLDOWN_MS = 60 * 1000; // 60 seconds

export function getClientFingerprint(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  const realIp = headers.get("x-real-ip");
  const ip = forwarded?.split(",")[0]?.trim() || realIp || "local";
  return ip;
}

export function checkHoneypot(honeypotValue?: string): boolean {
  return Boolean(honeypotValue && honeypotValue.trim().length > 0);
}

export function checkRateLimit(key: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const existing = rateLimitStore.get(key);

  if (!existing || now - existing.windowStart > WINDOW_MS) {
    rateLimitStore.set(key, { count: 1, windowStart: now });
    return { allowed: true };
  }

  if (existing.count >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfterSec = Math.ceil((WINDOW_MS - (now - existing.windowStart)) / 1000);
    return { allowed: false, retryAfterSec };
  }

  existing.count += 1;
  rateLimitStore.set(key, existing);
  return { allowed: true };
}

export function checkDuplicateSubmission(payloadKey: string): boolean {
  const now = Date.now();
  // Periodic cleanup
  for (const [hash, ts] of recentSubmissionHashes.entries()) {
    if (now - ts > DUPLICATE_COOLDOWN_MS) {
      recentSubmissionHashes.delete(hash);
    }
  }

  const hash = crypto.createHash("sha256").update(payloadKey).digest("hex");
  const lastSeen = recentSubmissionHashes.get(hash);

  if (lastSeen && now - lastSeen < DUPLICATE_COOLDOWN_MS) {
    return true;
  }

  recentSubmissionHashes.set(hash, now);
  return false;
}
