import { NextRequest, NextResponse } from "next/server";
import { getResearchRepository } from "@/lib/storage";
import { ResearchCategory, TargetAudience } from "@/lib/types/domain";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q") ?? undefined;
  const labId = searchParams.get("labId") ?? undefined;
  const category = (searchParams.get("category") as ResearchCategory | "all" | null) ?? undefined;
  const direction = searchParams.get("direction") ?? undefined;
  const audience = (searchParams.get("audience") as TargetAudience | "all" | null) ?? undefined;
  const onlyOpen = searchParams.get("onlyOpen") === "true";

  try {

    const repo = getResearchRepository();
    const items = await repo.listPublicResearch({
      q,
      labId,
      category,
      direction,
      audience,
      onlyOpen,
    });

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
