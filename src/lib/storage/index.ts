import { DemoRepository } from "@/lib/storage/demo-repository";
import { GoogleSheetsRepository } from "@/lib/storage/google-sheets-repository";
import { ResearchRepository } from "@/lib/storage/repository";

declare global {
  var __iuDemoRepository: DemoRepository | undefined;
  var __iuSheetsRepository: GoogleSheetsRepository | undefined;
}

function getDemoSingleton(): DemoRepository {
  if (!globalThis.__iuDemoRepository) {
    globalThis.__iuDemoRepository = new DemoRepository();
  }
  return globalThis.__iuDemoRepository;
}

/**
 * Returns the active storage repository based on STORAGE_PROVIDER env var.
 * Defaults to "demo" until the Google Sheets schema is finalized and approved.
 */
export function getResearchRepository(): ResearchRepository {
  const provider = process.env.STORAGE_PROVIDER?.trim().toLowerCase();
  const demo = getDemoSingleton();

  if (provider === "google_sheets") {
    if (!globalThis.__iuSheetsRepository) {
      globalThis.__iuSheetsRepository = new GoogleSheetsRepository(demo);
    }
    return globalThis.__iuSheetsRepository;
  }

  return demo;
}
