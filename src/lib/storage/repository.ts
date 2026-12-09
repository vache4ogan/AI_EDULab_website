import {
  CreateApplicationInput,
  CreateResearchInput,
  PublicResearchItem,
  ResearchFilterParams,
  ResearchItem,
  StudentApplication,
} from "@/lib/types/domain";

export type StorageMode = "demo" | "google_sheets";

export interface StorageStatus {
  mode: StorageMode;
  writeEnabled: boolean;
  spreadsheetConfigured: boolean;
  oauthConfigured: boolean;
}

/**
 * Storage abstraction layer.
 * Implemented by DemoRepository (MVP / local dev) and GoogleSheetsRepository (OAuth 2.0).
 * Can be swapped to a PostgreSQL / Prisma / Drizzle repository without changing UI or API routes.
 */
export interface ResearchRepository {
  getStorageStatus(): StorageStatus;
  listPublicResearch(filters?: ResearchFilterParams): Promise<PublicResearchItem[]>;
  listAllResearch(): Promise<ResearchItem[]>;
  getResearchById(id: string): Promise<ResearchItem | null>;
  getPublicResearchById(id: string): Promise<PublicResearchItem | null>;
  createResearch(input: CreateResearchInput): Promise<ResearchItem>;
  listApplications(): Promise<StudentApplication[]>;
  createApplication(input: CreateApplicationInput): Promise<StudentApplication>;
}

/**
 * Strips private fields (e.g., direct supervisor contact, internal flags)
 * before exposing research records to the public student catalog.
 */
export function toPublicResearchItem(item: ResearchItem): PublicResearchItem {
  return {
    id: item.id,
    labId: item.labId,
    labName: item.labName,
    category: item.category,
    title: item.title,
    shortSummary: item.shortSummary,
    description: item.description,
    researchDirection: item.researchDirection,
    supervisorName: item.supervisorName,
    supervisorRole: item.supervisorRole,
    requiredHelp: item.requiredHelp,
    requiredSkills: item.requiredSkills,
    expectedOutcomes: item.expectedOutcomes,
    timeline: item.timeline,
    targetAudience: item.targetAudience,
    isOpenForStudents: item.isOpenForStudents,
    status: item.status,
    createdAt: item.createdAt,
    customFields: item.customFields,
  };
}

export function filterPublicResearch(
  items: PublicResearchItem[],
  filters?: ResearchFilterParams,
): PublicResearchItem[] {
  if (!filters) return items;

  const query = filters.q?.trim().toLowerCase() ?? "";

  return items.filter((item) => {
    if (filters.labId && filters.labId !== "all" && item.labId !== filters.labId) {
      return false;
    }

    if (filters.category && filters.category !== "all" && item.category !== filters.category) {
      return false;
    }

    if (
      filters.direction &&
      filters.direction !== "all" &&
      item.researchDirection !== filters.direction
    ) {
      return false;
    }

    if (filters.audience && filters.audience !== "all") {
      if (filters.audience === "external" && item.targetAudience === "innopolis") {
        return false;
      }
      if (filters.audience === "innopolis" && item.targetAudience === "external") {
        return false;
      }
    }

    if (filters.onlyOpen && !item.isOpenForStudents) {
      return false;
    }

    if (query) {
      const haystack = [
        item.id,
        item.title,
        item.shortSummary,
        item.description,
        item.labName,
        item.researchDirection,
        item.supervisorName,
        item.requiredHelp,
        item.requiredSkills.join(" "),
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });
}
