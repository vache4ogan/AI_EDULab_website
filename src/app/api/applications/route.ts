import { NextRequest, NextResponse } from "next/server";
import { notifySupervisorAboutApplication } from "@/lib/notifications/email-notifier";
import {
  checkDuplicateSubmission,
  checkHoneypot,
  checkRateLimit,
  getClientFingerprint,
} from "@/lib/security/anti-spam";
import { getResearchRepository } from "@/lib/storage";
import { createApplicationSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Silent drop for honeypot bots
    if (checkHoneypot(typeof body?.website === "string" ? body.website : "")) {
      return NextResponse.json(
        {
          ok: true,
          application: { id: "APP-ACCEPTED", status: "new" },
        },
        { status: 201 },
      );
    }

    const fingerprint = getClientFingerprint(request.headers);
    const rate = checkRateLimit(`app:${fingerprint}`);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Слишком много отправок. Пожалуйста, повторите попытку через ${rate.retryAfterSec ?? 60} сек.`,
        },
        { status: 429 },
      );
    }

    const parsed = createApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Проверьте корректность заполнения полей формы.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const duplicateKey = `app:${data.studentEmail.toLowerCase()}:${data.applicationType}:${data.researchId ?? "general"}:${data.motivation.slice(0, 80)}`;
    if (checkDuplicateSubmission(duplicateKey)) {
      return NextResponse.json(
        {
          error: "Похожая заявка уже была отправлена менее минуты назад. Повторная отправка заблокирована.",
        },
        { status: 409 },
      );
    }

    const repo = getResearchRepository();

    // If tied to a specific research item, verify it exists and is public
    let supervisorContact: string | null = null;
    if (data.applicationType === "project" && data.researchId) {
      const research = await repo.getResearchById(data.researchId);
      if (!research || !research.isPublic) {
        return NextResponse.json(
          { error: "Выбранное исследование недоступно для подачи заявки." },
          { status: 404 },
        );
      }
      supervisorContact = research.supervisorContact;
    }

    const application = await repo.createApplication({
      applicationType: data.applicationType,
      researchId: data.researchId ?? null,
      preferredLabId: data.preferredLabId ?? null,
      studentFullName: data.studentFullName,
      studentEmail: data.studentEmail,
      universityType: data.universityType,
      universityName:
        data.universityType === "innopolis" ? "Университет Иннополис" : data.universityName,
      educationLevel: data.educationLevel,
      studentTrack: data.studentTrack,
      currentResearchInfo: data.currentResearchInfo ?? "",
      skills: data.skills,
      motivation: data.motivation,
      links: data.links ?? "",
    });

    // Optional non-blocking email notification hook
    await notifySupervisorAboutApplication(application, supervisorContact);

    return NextResponse.json(
      {
        ok: true,
        application: {
          id: application.id,
          status: application.status,
          createdAt: application.createdAt,
          researchTitle: application.researchTitle,
          labName: application.labName,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("[POST /api/applications] Error:", error);
    return NextResponse.json(
      { error: "Не удалось сохранить заявку. Попробуйте снова позже." },
      { status: 500 },
    );
  }
}
