import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  FACULTY_COOKIE_NAME,
  getFacultyCookieOptions,
  isAuthConfigured,
  isFacultyAuthenticated,
  isUsingDemoPassword,
  verifyFacultyPassword,
} from "@/lib/auth/faculty-auth";
import { checkRateLimit, getClientFingerprint } from "@/lib/security/anti-spam";
import { facultyLoginSchema } from "@/lib/validation/schemas";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET() {
  const authenticated = await isFacultyAuthenticated();
  return NextResponse.json(
    {
      authenticated,
      demoPasswordMode: isUsingDemoPassword(),
    },
    { headers: NO_STORE_HEADERS },
  );
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Некорректный формат JSON." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    if (!isAuthConfigured()) {
      return NextResponse.json(
        { error: "Серверная авторизация не настроена (проверьте переменные окружения)." },
        { status: 503, headers: NO_STORE_HEADERS },
      );
    }

    const fingerprint = getClientFingerprint(request.headers);
    // Stricter rate limit for faculty password login: 5 attempts / 15 min
    const rate = checkRateLimit(`faculty-login:${fingerprint}`, 5, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Слишком много попыток входа. Попробуйте немного позже." },
        { status: 429, headers: NO_STORE_HEADERS },
      );
    }

    const parsed = facultyLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Введите пароль доступа." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    if (!verifyFacultyPassword(parsed.data.password)) {
      return NextResponse.json(
        { error: "Неверный пароль. Проверьте данные доступа для преподавателей." },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const token = createSessionToken();
    const response = NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
    response.cookies.set({
      ...getFacultyCookieOptions(),
      value: token,
    });
    return response;
  } catch (error) {
    console.error("[POST /api/faculty/auth] Error:", error);
    return NextResponse.json(
      { error: "Ошибка авторизации." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  response.cookies.set({
    name: FACULTY_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
