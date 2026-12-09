import { NextRequest, NextResponse } from "next/server";
import { isFacultyAuthenticated } from "@/lib/auth/faculty-auth";
import {
  checkHoneypot,
  isDuplicateSubmission,
  recordSubmission,
} from "@/lib/security/anti-spam";
import { getResearchRepository } from "@/lib/storage";
import { createResearchSchema } from "@/lib/validation/schemas";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, private" };

export async function GET() {
  const authenticated = await isFacultyAuthenticated();
  if (!authenticated) {
    return NextResponse.json(
      { error: "Требуется авторизация преподавателя." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const repo = getResearchRepository();
    const [researchItems, applications] = await Promise.all([
      repo.listAllResearch(),
      repo.listApplications(),
    ]);

    return NextResponse.json(
      {
        researchItems,
        applications,
        storageStatus: repo.getStorageStatus(),
      },
      { headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    console.error("[GET /api/faculty/research] Error:", error);
    return NextResponse.json(
      { error: "Не удалось загрузить данные лабораторий." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(request: NextRequest) {
  const authenticated = await isFacultyAuthenticated();
  if (!authenticated) {
    return NextResponse.json(
      { error: "Требуется авторизация преподавателя." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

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
    const rawBody = body && typeof body === "object" ? (body as Record<string, unknown>) : {};

    if (checkHoneypot(typeof rawBody.website === "string" ? rawBody.website : "")) {
      return NextResponse.json({ ok: true }, { status: 201, headers: NO_STORE_HEADERS });
    }

    const parsed = createResearchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Проверьте корректность заполнения полей.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const data = parsed.data;
    const duplicateKey = `res:${data.labId}:${data.supervisorContact.toLowerCase()}:${data.title.toLowerCase()}`;
    if (isDuplicateSubmission(duplicateKey)) {
      return NextResponse.json(
        { error: "Идентичная запись уже была добавлена менее минуты назад." },
        { status: 409, headers: NO_STORE_HEADERS },
      );
    }

    const skills = data.requiredSkillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const cleanedCustomFields: Record<string, string> = {};
    if (data.customFields) {
      for (const [k, v] of Object.entries(data.customFields)) {
        if (v.trim()) {
          cleanedCustomFields[k] = v.trim();
        }
      }
    }

    const repo = getResearchRepository();
    const created = await repo.createResearch({
      labId: data.labId,
      category: data.category,
      title: data.title,
      shortSummary: data.shortSummary,
      description: data.description,
      researchDirection: data.researchDirection,
      supervisorName: data.supervisorName,
      supervisorRole: data.supervisorRole,
      supervisorContact: data.supervisorContact,
      requiredHelp: data.requiredHelp,
      requiredSkills: skills,
      expectedOutcomes: data.expectedOutcomes,
      timeline: data.timeline,
      targetAudience: data.targetAudience,
      isOpenForStudents: data.isOpenForStudents,
      isPublic: data.isPublic,
      status: data.status,
      customFields: Object.keys(cleanedCustomFields).length > 0 ? cleanedCustomFields : undefined,
    });

    recordSubmission(duplicateKey);

    return NextResponse.json({ ok: true, item: created }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error("[POST /api/faculty/research] Error:", error);
    return NextResponse.json(
      { error: "Не удалось сохранить запись. Попробуйте снова позже." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
