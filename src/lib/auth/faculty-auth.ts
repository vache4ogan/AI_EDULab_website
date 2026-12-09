import crypto from "crypto";
import { cookies } from "next/headers";

export const FACULTY_COOKIE_NAME = "iu_lab_faculty_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

const DEV_FALLBACK_PASSWORD = "innopolis-faculty-demo";
const DEV_FALLBACK_SECRET = "iu-research-portal-dev-session-secret-change-in-prod";

function getConfiguredPassword(): string {
  return process.env.FACULTY_ACCESS_PASSWORD?.trim() || DEV_FALLBACK_PASSWORD;
}

function getSessionSecret(): string {
  return process.env.SESSION_SECRET?.trim() || DEV_FALLBACK_SECRET;
}

export function isUsingDemoPassword(): boolean {
  return !process.env.FACULTY_ACCESS_PASSWORD?.trim();
}

function signPayload(payload: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies the temporary MVP faculty password on the server.
 * Isolated behind this module so it can be replaced with Innopolis University SSO (OIDC).
 */
export function verifyFacultyPassword(inputPassword: string): boolean {
  const expected = getConfiguredPassword();
  return safeEqual(inputPassword.trim(), expected);
}

export function createSessionToken(): string {
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  const payload = Buffer.from(JSON.stringify({ role: "faculty", exp: expiresAt })).toString(
    "base64url",
  );
  const signature = signPayload(payload);
  return `${payload}.${signature}`;
}

export function verifySessionToken(token?: string | null): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  const expectedSig = signPayload(payload);

  if (!safeEqual(signature, expectedSig)) {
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
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
