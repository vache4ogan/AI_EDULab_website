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

/**
 * Column mapping adapter between domain models and Google Sheets rows.
 * Adjust column indices here once the final Google Sheets schema is approved.
 * This module never creates or renames sheets/headers automatically.
 */

export function researchItemToSheetRow(item: ResearchItem): string[] {
  return [
    item.id,
    item.labId,
    item.labName,
    item.category,
    item.title,
    item.shortSummary,
    item.description,
    item.researchDirection,
    item.supervisorName,
    item.supervisorRole,
    item.supervisorContact,
    item.requiredHelp,
    item.requiredSkills.join(", "),
    item.expectedOutcomes,
    item.timeline,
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
      customFields = JSON.parse(row[21]) as Record<string, string>;
    } catch {
      customFields = undefined;
    }
  }

  return {
    id: row[0]?.trim() || "",
    labId: row[1]?.trim() || "lab-ai-edu",
    labName: row[2]?.trim() || "Лаборатория Университета Иннополис",
    category: (row[3]?.trim() as ResearchCategory) || "research",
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
    targetAudience: (row[15]?.trim() as TargetAudience) || "both",
    isOpenForStudents: (row[16] || "").toUpperCase() === "TRUE",
    isPublic: (row[17] || "").toUpperCase() === "TRUE",
    status: (row[18]?.trim() as ResearchStatus) || "active",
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
    app.researchTitle ?? "",
    app.labId ?? "",
    app.labName ?? "",
    app.supervisorName ?? "",
    app.studentFullName,
    app.studentEmail,
    app.universityType,
    app.universityName,
    app.educationLevel,
    app.studentTrack,
    app.currentResearchInfo,
    app.skills,
    app.motivation,
    app.links,
  ];
}

export function sheetRowToApplication(row: string[]): StudentApplication | null {
  if (!row || row.length < 11 || !row[0]?.trim()) {
    return null;
  }

  return {
    id: row[0]?.trim() || "",
    createdAt: row[1]?.trim() || new Date().toISOString(),
    status: (row[2]?.trim() as ApplicationStatus) || "new",
    applicationType: (row[3]?.trim() as ApplicationType) || "project",
    researchId: row[4]?.trim() || null,
    researchTitle: row[5]?.trim() || null,
    labId: row[6]?.trim() || null,
    labName: row[7]?.trim() || null,
    supervisorName: row[8]?.trim() || null,
    studentFullName: row[9]?.trim() || "",
    studentEmail: row[10]?.trim() || "",
    universityType: (row[11]?.trim() as UniversityType) || "innopolis",
    universityName: row[12]?.trim() || "",
    educationLevel: (row[13]?.trim() as EducationLevel) || "bachelor",
    studentTrack: (row[14]?.trim() as StudentTrack) || "newcomer",
    currentResearchInfo: row[15]?.trim() || "",
    skills: row[16]?.trim() || "",
    motivation: row[17]?.trim() || "",
    links: row[18]?.trim() || "",
  };
}
