import crypto from "crypto";

interface RateRecord {
  count: number;
  windowStart: number;
}

const rateLimitStore = new Map<string, RateRecord>();
const recentSubmissionHashes = new Map<string, number>();

const DEFAULT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const DEFAULT_MAX_REQUESTS = 15;
const DUPLICATE_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_STORE_ENTRIES = 10_000;

export function getClientFingerprint(headers: Headers): string {
  if (process.env.TRUST_PROXY === "true") {
    const realIp = headers.get("x-real-ip")?.trim();
    if (realIp) return realIp;
    const forwarded = headers.get("x-forwarded-for");
    if (forwarded) {
      const ips = forwarded
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (ips.length > 0) return ips[ips.length - 1];
    }
  }
  const userAgent = headers.get("user-agent")?.slice(0, 80) || "unknown";
  return crypto.createHash("sha256").update(userAgent).digest("hex").slice(0, 16);
}

export function checkHoneypot(honeypotValue?: string): boolean {
  return Boolean(honeypotValue && honeypotValue.trim().length > 0);
}

function evictExpiredRateLimits(now: number, windowMs: number) {
  for (const [k, rec] of rateLimitStore.entries()) {
    if (now - rec.windowStart > windowMs) {
      rateLimitStore.delete(k);
    }
  }
  while (rateLimitStore.size >= MAX_STORE_ENTRIES) {
    const oldestKey = rateLimitStore.keys().next().value;
    if (oldestKey === undefined) break;
    rateLimitStore.delete(oldestKey);
  }
}

export function checkRateLimit(
  key: string,
  maxRequests = DEFAULT_MAX_REQUESTS,
  windowMs = DEFAULT_WINDOW_MS,
): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  if (rateLimitStore.size > 500) {
    evictExpiredRateLimits(now, windowMs);
  }

  const existing = rateLimitStore.get(key);

  if (!existing || now - existing.windowStart > windowMs) {
    rateLimitStore.set(key, { count: 1, windowStart: now });
    return { allowed: true };
  }

  if (existing.count >= maxRequests) {
    const retryAfterSec = Math.ceil((windowMs - (now - existing.windowStart)) / 1000);
    return { allowed: false, retryAfterSec };
  }

  existing.count += 1;
  rateLimitStore.set(key, existing);
  return { allowed: true };
}

function hashPayload(payloadKey: string): string {
  return crypto.createHash("sha256").update(payloadKey).digest("hex");
}

function cleanupSubmissions(now: number) {
  for (const [hash, ts] of recentSubmissionHashes.entries()) {
    if (now - ts > DUPLICATE_COOLDOWN_MS) {
      recentSubmissionHashes.delete(hash);
    }
  }
  while (recentSubmissionHashes.size >= MAX_STORE_ENTRIES) {
    const oldestKey = recentSubmissionHashes.keys().next().value;
    if (oldestKey === undefined) break;
    recentSubmissionHashes.delete(oldestKey);
  }
}

export function isDuplicateSubmission(payloadKey: string): boolean {
  const now = Date.now();
  cleanupSubmissions(now);
  const hash = hashPayload(payloadKey);
  const lastSeen = recentSubmissionHashes.get(hash);
  return Boolean(lastSeen && now - lastSeen < DUPLICATE_COOLDOWN_MS);
}

export function recordSubmission(payloadKey: string): void {
  const now = Date.now();
  cleanupSubmissions(now);
  recentSubmissionHashes.set(hashPayload(payloadKey), now);
}
