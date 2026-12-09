import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  FACULTY_COOKIE_NAME,
  getFacultyCookieOptions,
  isFacultyAuthenticated,
  isUsingDemoPassword,
  verifyFacultyPassword,
} from "@/lib/auth/faculty-auth";
import { checkRateLimit, getClientFingerprint } from "@/lib/security/anti-spam";
import { facultyLoginSchema } from "@/lib/validation/schemas";

export async function GET() {
  const authenticated = await isFacultyAuthenticated();
  return NextResponse.json({
    authenticated,
    demoPasswordMode: isUsingDemoPassword(),
  });
}

export async function POST(request: NextRequest) {
  try {
    const fingerprint = getClientFingerprint(request.headers);
    const rate = checkRateLimit(`faculty-login:${fingerprint}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Слишком много попыток входа. Попробуйте немного позже." },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = facultyLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Введите пароль доступа." }, { status: 400 });
    }

    if (!verifyFacultyPassword(parsed.data.password)) {
      return NextResponse.json(
        { error: "Неверный пароль. Проверьте данные доступа для преподавателей." },
        { status: 401 },
      );
    }

    const token = createSessionToken();
    const response = NextResponse.json({ ok: true });
    response.cookies.set({
      ...getFacultyCookieOptions(),
      value: token,
    });
    return response;
  } catch (error) {
    console.error("[POST /api/faculty/auth] Error:", error);
    return NextResponse.json({ error: "Ошибка авторизации." }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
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
