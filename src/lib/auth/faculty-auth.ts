import crypto from "crypto";
import { cookies } from "next/headers";

export const FACULTY_COOKIE_NAME = "iu_lab_faculty_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

const DEV_FALLBACK_PASSWORD = "innopolis-faculty-demo";
const DEV_FALLBACK_SECRET = "iu-research-portal-dev-session-secret-change-in-prod";

function isProd(): boolean {
  return process.env.NODE_ENV === "production";
}

function getConfiguredPassword(): string | null {
  const configured = process.env.FACULTY_ACCESS_PASSWORD;
  if (configured && configured.length > 0) {
    return configured;
  }
  return isProd() ? null : DEV_FALLBACK_PASSWORD;
}

function getSessionSecret(): string | null {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  return isProd() ? null : DEV_FALLBACK_SECRET;
}

export function isUsingDemoPassword(): boolean {
  return !isProd() && !process.env.FACULTY_ACCESS_PASSWORD;
}

export function isAuthConfigured(): boolean {
  return Boolean(getConfiguredPassword() && getSessionSecret());
}

function signPayload(payload: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64url");
}

function timingSafeStringEqual(a: string, b: string): boolean {
  // Hash both strings to fixed 32-byte digests so timing never leaks length
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Verifies the temporary MVP faculty password on the server.
 * Fails closed in production if FACULTY_ACCESS_PASSWORD or SESSION_SECRET is missing.
 */
export function verifyFacultyPassword(inputPassword: string): boolean {
  const expected = getConfiguredPassword();
  const secret = getSessionSecret();
  if (!expected || !secret) {
    return false;
  }
  return timingSafeStringEqual(inputPassword, expected);
}

export function createSessionToken(): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("SESSION_SECRET is not configured for production.");
  }
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  const payload = Buffer.from(JSON.stringify({ role: "faculty", exp: expiresAt })).toString(
    "base64url",
  );
  const signature = signPayload(payload, secret);
  return `${payload}.${signature}`;
}

export function verifySessionToken(token?: string | null): boolean {
  if (!token) return false;
  const secret = getSessionSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  const expectedSig = signPayload(payload, secret);

  if (!timingSafeStringEqual(signature, expectedSig)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === "faculty" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export async function isFacultyAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(FACULTY_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getFacultyCookieOptions() {
  return {
    name: FACULTY_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProd(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
