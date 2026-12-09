import { NextRequest, NextResponse } from "next/server";
import { isFacultyAuthenticated } from "@/lib/auth/faculty-auth";
import { checkDuplicateSubmission, checkHoneypot } from "@/lib/security/anti-spam";
import { getResearchRepository } from "@/lib/storage";
import { createResearchSchema } from "@/lib/validation/schemas";

export async function GET() {
  const authenticated = await isFacultyAuthenticated();
  if (!authenticated) {
    return NextResponse.json({ error: "Требуется авторизация преподавателя." }, { status: 401 });
  }

  try {
    const repo = getResearchRepository();
    const [researchItems, applications] = await Promise.all([
      repo.listAllResearch(),
      repo.listApplications(),
    ]);

    return NextResponse.json({
      researchItems,
      applications,
      storageStatus: repo.getStorageStatus(),
    });
  } catch (error) {
    console.error("[GET /api/faculty/research] Error:", error);
    return NextResponse.json(
      { error: "Не удалось загрузить данные лабораторий." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const authenticated = await isFacultyAuthenticated();
  if (!authenticated) {
    return NextResponse.json({ error: "Требуется авторизация преподавателя." }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (checkHoneypot(typeof body?.website === "string" ? body.website : "")) {
      return NextResponse.json({ ok: true }, { status: 201 });
    }

    const parsed = createResearchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Проверьте корректность заполнения полей.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const duplicateKey = `res:${data.labId}:${data.supervisorContact.toLowerCase()}:${data.title.toLowerCase()}`;
    if (checkDuplicateSubmission(duplicateKey)) {
      return NextResponse.json(
        { error: "Идентичная запись уже была добавлена менее минуты назад." },
        { status: 409 },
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

    return NextResponse.json({ ok: true, item: created }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/faculty/research] Error:", error);
    return NextResponse.json(
      { error: "Не удалось сохранить запись. Попробуйте снова позже." },
      { status: 500 },
    );
  }
}
