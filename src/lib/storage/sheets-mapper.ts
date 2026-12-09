import {
  ApplicationStatus,
  ApplicationType,
  EducationLevel,
  ResearchCategory,
  ResearchItem,
  ResearchStatus,
  StudentApplication,
  StudentTrack,
  TargetAudience,
  UniversityType,
} from "@/lib/types/domain";

const VALID_CATEGORIES = new Set<ResearchCategory>([
  "research",
  "paper",
  "thesis",
  "conference",
  "student_task",
]);
const VALID_STATUSES = new Set<ResearchStatus>(["active", "planned", "recruiting", "completed"]);
const VALID_AUDIENCES = new Set<TargetAudience>(["innopolis", "external", "both"]);
const VALID_APP_STATUSES = new Set<ApplicationStatus>(["new", "in_review", "accepted", "rejected"]);
const VALID_APP_TYPES = new Set<ApplicationType>(["project", "general", "ongoing_research"]);
const VALID_UNI_TYPES = new Set<UniversityType>(["innopolis", "external"]);
const VALID_EDU_LEVELS = new Set<EducationLevel>(["bachelor", "master", "phd", "other"]);
const VALID_TRACKS = new Set<StudentTrack>(["newcomer", "already_researching"]);

function parseEnum<T extends string>(value: string | undefined, valid: Set<T>, fallback: T): T {
  const trimmed = value?.trim() as T | undefined;
  return trimmed && valid.has(trimmed) ? trimmed : fallback;
}

/**
 * Defense-in-depth against CSV/Spreadsheet Formula Injection.
 * Escapes leading =, +, -, @, tab, or CR when writing untrusted values to sheets.
 */
function sanitizeSheetCell(value: string): string {
  if (!value) return "";
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function researchItemToSheetRow(item: ResearchItem): string[] {
  return [
    item.id,
    item.labId,
    sanitizeSheetCell(item.labName),
    item.category,
    sanitizeSheetCell(item.title),
    sanitizeSheetCell(item.shortSummary),
    sanitizeSheetCell(item.description),
    sanitizeSheetCell(item.researchDirection),
    sanitizeSheetCell(item.supervisorName),
    sanitizeSheetCell(item.supervisorRole),
    sanitizeSheetCell(item.supervisorContact),
    sanitizeSheetCell(item.requiredHelp),
    sanitizeSheetCell(item.requiredSkills.join(", ")),
    sanitizeSheetCell(item.expectedOutcomes),
    sanitizeSheetCell(item.timeline),
    item.targetAudience,
    item.isOpenForStudents ? "TRUE" : "FALSE",
    item.isPublic ? "TRUE" : "FALSE",
    item.status,
    item.createdAt,
    item.updatedAt,
    item.customFields ? JSON.stringify(item.customFields) : "{}",
  ];
}

export function sheetRowToResearchItem(row: string[]): ResearchItem | null {
  if (!row || row.length < 5 || !row[0]?.trim()) {
    return null;
  }

  let customFields: Record<string, string> | undefined;
  if (row[21]) {
    try {
      const parsed = JSON.parse(row[21]);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        customFields = parsed as Record<string, string>;
      }
    } catch {
      customFields = undefined;
    }
  }

  return {
    id: row[0]?.trim() || "",
    labId: row[1]?.trim() || "lab-ai-edu",
    labName: row[2]?.trim() || "Лаборатория Университета Иннополис",
    category: parseEnum(row[3], VALID_CATEGORIES, "research"),
    title: row[4]?.trim() || "",
    shortSummary: row[5]?.trim() || "",
    description: row[6]?.trim() || "",
    researchDirection: row[7]?.trim() || "",
    supervisorName: row[8]?.trim() || "",
    supervisorRole: row[9]?.trim() || "",
    supervisorContact: row[10]?.trim() || "",
    requiredHelp: row[11]?.trim() || "",
    requiredSkills: (row[12] || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    expectedOutcomes: row[13]?.trim() || "",
    timeline: row[14]?.trim() || "",
    targetAudience: parseEnum(row[15], VALID_AUDIENCES, "both"),
    isOpenForStudents: (row[16] || "").toUpperCase() === "TRUE",
    isPublic: (row[17] || "").toUpperCase() === "TRUE",
    status: parseEnum(row[18], VALID_STATUSES, "active"),
    createdAt: row[19]?.trim() || new Date().toISOString(),
    updatedAt: row[20]?.trim() || new Date().toISOString(),
    customFields,
  };
}

export function applicationToSheetRow(app: StudentApplication): string[] {
  return [
    app.id,
    app.createdAt,
    app.status,
    app.applicationType,
    app.researchId ?? "",
    sanitizeSheetCell(app.researchTitle ?? ""),
    app.labId ?? "",
    sanitizeSheetCell(app.labName ?? ""),
    sanitizeSheetCell(app.supervisorName ?? ""),
    sanitizeSheetCell(app.studentFullName),
    sanitizeSheetCell(app.studentEmail),
    app.universityType,
    sanitizeSheetCell(app.universityName),
    app.educationLevel,
    app.studentTrack,
    sanitizeSheetCell(app.currentResearchInfo),
    sanitizeSheetCell(app.skills),
    sanitizeSheetCell(app.motivation),
    sanitizeSheetCell(app.links),
  ];
}

export function sheetRowToApplication(row: string[]): StudentApplication | null {
  if (!row || row.length < 11 || !row[0]?.trim()) {
    return null;
  }

  return {
    id: row[0]?.trim() || "",
    createdAt: row[1]?.trim() || new Date().toISOString(),
    status: parseEnum(row[2], VALID_APP_STATUSES, "new"),
    applicationType: parseEnum(row[3], VALID_APP_TYPES, "project"),
    researchId: row[4]?.trim() || null,
    researchTitle: row[5]?.trim() || null,
    labId: row[6]?.trim() || null,
    labName: row[7]?.trim() || null,
    supervisorName: row[8]?.trim() || null,
    studentFullName: row[9]?.trim() || "",
    studentEmail: row[10]?.trim() || "",
    universityType: parseEnum(row[11], VALID_UNI_TYPES, "innopolis"),
    universityName: row[12]?.trim() || "",
    educationLevel: parseEnum(row[13], VALID_EDU_LEVELS, "bachelor"),
    studentTrack: parseEnum(row[14], VALID_TRACKS, "newcomer"),
    currentResearchInfo: row[15]?.trim() || "",
    skills: row[16]?.trim() || "",
    motivation: row[17]?.trim() || "",
    links: row[18]?.trim() || "",
  };
}
