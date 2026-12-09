import { after, NextRequest, NextResponse } from "next/server";
import { notifySupervisorAboutApplication } from "@/lib/notifications/email-notifier";
import {
  checkHoneypot,
  checkRateLimit,
  getClientFingerprint,
  isDuplicateSubmission,
  recordSubmission,
} from "@/lib/security/anti-spam";
import { getResearchRepository } from "@/lib/storage";
import { createApplicationSchema } from "@/lib/validation/schemas";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный формат JSON в запросе." }, { status: 400 });
  }

  try {
    const rawBody = body && typeof body === "object" ? (body as Record<string, unknown>) : {};

    // Silent drop for honeypot bots
    if (checkHoneypot(typeof rawBody.website === "string" ? rawBody.website : "")) {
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

    const parsed = createApplicationSchema.safeParse(rawBody);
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
    const normalizedResearchId = data.applicationType === "project" ? (data.researchId ?? null) : null;
    const duplicateKey = `app:${data.studentEmail.toLowerCase()}:${data.applicationType}:${normalizedResearchId ?? "general"}:${data.motivation.slice(0, 80)}`;
    if (isDuplicateSubmission(duplicateKey)) {
      return NextResponse.json(
        {
          error: "Похожая заявка уже была отправлена менее минуты назад. Повторная отправка заблокирована.",
        },
        { status: 409 },
      );
    }

    const repo = getResearchRepository();

    let supervisorContact: string | null = null;
    if (data.applicationType === "project" && normalizedResearchId) {
      const research = await repo.getResearchById(normalizedResearchId);
      if (!research || !research.isPublic) {
        return NextResponse.json(
          { error: "Выбранное исследование недоступно для подачи заявки." },
          { status: 404 },
        );
      }
      if (!research.isOpenForStudents) {
        return NextResponse.json(
          { error: "Набор студентов на выбранное исследование сейчас закрыт." },
          { status: 409 },
        );
      }
      if (research.targetAudience !== "both" && research.targetAudience !== data.universityType) {
        return NextResponse.json(
          { error: "Это исследование доступно только для указанной в карточке аудитории вузов." },
          { status: 403 },
        );
      }
      supervisorContact = research.supervisorContact;
    }

    const application = await repo.createApplication({
      applicationType: data.applicationType,
      researchId: normalizedResearchId,
      preferredLabId: data.preferredLabId || null,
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

    recordSubmission(duplicateKey);

    // Non-blocking background email notification after response is sent
    after(async () => {
      await notifySupervisorAboutApplication(application, supervisorContact);
    });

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
