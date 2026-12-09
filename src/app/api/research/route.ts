import { NextRequest, NextResponse } from "next/server";
import { getResearchRepository } from "@/lib/storage";
import { publicResearchQuerySchema } from "@/lib/validation/schemas";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const parsed = publicResearchQuerySchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    labId: searchParams.get("labId") ?? undefined,
    category: searchParams.get("category") ?? undefined,
    direction: searchParams.get("direction") ?? undefined,
    audience: searchParams.get("audience") ?? undefined,
    onlyOpen: searchParams.get("onlyOpen") === "true" ? true : undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Некорректные параметры фильтрации." },
      { status: 400 },
    );
  }

  try {
    const repo = getResearchRepository();
    const items = await repo.listPublicResearch(parsed.data);

    return NextResponse.json({
      items,
      total: items.length,
    });
  } catch (error) {
    console.error("[GET /api/research] Error:", error);
    return NextResponse.json(
      { error: "Не удалось загрузить каталог исследований. Попробуйте позже." },
      { status: 500 },
    );
  }
}
