import { LABORATORIES } from "@/lib/data/seed";
import { DemoRepository } from "@/lib/storage/demo-repository";
import {
  getGoogleSheetsClient,
  getGoogleSheetsConfig,
  isGoogleOAuthConfigured,
} from "@/lib/storage/google-sheets-client";
import {
  filterPublicResearch,
  ResearchRepository,
  StorageStatus,
  toPublicResearchItem,
} from "@/lib/storage/repository";
import {
  applicationToSheetRow,
  researchItemToSheetRow,
  sheetRowToApplication,
  sheetRowToResearchItem,
} from "@/lib/storage/sheets-mapper";
import {
  CreateApplicationInput,
  CreateResearchInput,
  PublicResearchItem,
  ResearchFilterParams,
  ResearchItem,
  StudentApplication,
} from "@/lib/types/domain";
import { generateEntityId } from "@/lib/utils";

/**
 * Google Sheets API v4 repository using OAuth 2.0 + Refresh Token.
 *
 * Safety guarantee:
 * - Never creates, deletes, or alters sheets/headers automatically.
 * - Writes are gated behind GOOGLE_SHEETS_WRITE_ENABLED=true so existing
 *   spreadsheet tabs remain untouched until the column schema is approved.
 * - Falls back gracefully to DemoRepository on read if the configured range
 *   does not yet exist in the spreadsheet.
 */
export class GoogleSheetsRepository implements ResearchRepository {
  private fallbackDemo: DemoRepository;

  constructor(fallbackDemo: DemoRepository) {
    this.fallbackDemo = fallbackDemo;
  }

  getStorageStatus(): StorageStatus {
    const config = getGoogleSheetsConfig();
    return {
      mode: "google_sheets",
      writeEnabled: config.writeEnabled,
      spreadsheetConfigured: Boolean(config.spreadsheetId),
      oauthConfigured: isGoogleOAuthConfigured(config),
    };
  }

  async listAllResearch(): Promise<ResearchItem[]> {
    const config = getGoogleSheetsConfig();
    if (!isGoogleOAuthConfigured(config)) {
      return this.fallbackDemo.listAllResearch();
    }

    try {
      const sheets = getGoogleSheetsClient();
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: config.spreadsheetId,
        range: config.researchRange,
      });

      const rows = response.data.values ?? [];
      const parsed = rows
        .map((row) => sheetRowToResearchItem(row.map(String)))
        .filter((item): item is ResearchItem => item !== null);

      if (parsed.length === 0) {
        return this.fallbackDemo.listAllResearch();
      }

      return parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (error) {
      console.warn(
        "[GoogleSheetsRepository] Unable to read research range; falling back to demo data:",
        error instanceof Error ? error.message : error,
      );
      return this.fallbackDemo.listAllResearch();
    }
  }

  async listPublicResearch(filters?: ResearchFilterParams): Promise<PublicResearchItem[]> {
    const all = await this.listAllResearch();
    const publicItems = all.filter((item) => item.isPublic).map(toPublicResearchItem);
    return filterPublicResearch(publicItems, filters);
  }

  async getResearchById(id: string): Promise<ResearchItem | null> {
    const all = await this.listAllResearch();
    return all.find((item) => item.id === id) ?? null;
  }

  async getPublicResearchById(id: string): Promise<PublicResearchItem | null> {
    const all = await this.listAllResearch();
    const found = all.find((item) => item.id === id && item.isPublic);
    return found ? toPublicResearchItem(found) : null;
  }

  async createResearch(input: CreateResearchInput): Promise<ResearchItem> {
    const config = getGoogleSheetsConfig();
    if (!config.writeEnabled || !isGoogleOAuthConfigured(config)) {
      return this.fallbackDemo.createResearch(input);
    }

    const lab = LABORATORIES.find((l) => l.id === input.labId);
    const now = new Date().toISOString();

    const newItem: ResearchItem = {
      id: generateEntityId("RES"),
      labId: input.labId,
      labName: lab?.name ?? "Лаборатория Университета Иннополис",
      category: input.category,
      title: input.title,
      shortSummary: input.shortSummary,
      description: input.description,
      researchDirection: input.researchDirection,
      supervisorName: input.supervisorName,
      supervisorRole: input.supervisorRole,
      supervisorContact: input.supervisorContact,
      requiredHelp: input.requiredHelp,
      requiredSkills: input.requiredSkills,
      expectedOutcomes: input.expectedOutcomes,
      timeline: input.timeline,
      targetAudience: input.targetAudience,
      isOpenForStudents: input.isOpenForStudents,
      isPublic: input.isPublic,
      status: input.status,
      createdAt: now,
      updatedAt: now,
      customFields: input.customFields,
    };

    const sheets = getGoogleSheetsClient();
    await sheets.spreadsheets.values.append({
      spreadsheetId: config.spreadsheetId,
      range: config.researchRange,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [researchItemToSheetRow(newItem)],
      },
    });

    return newItem;
  }

  async listApplications(): Promise<StudentApplication[]> {
    const config = getGoogleSheetsConfig();
    if (!isGoogleOAuthConfigured(config)) {
      return this.fallbackDemo.listApplications();
    }

    try {
      const sheets = getGoogleSheetsClient();
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: config.spreadsheetId,
        range: config.applicationsRange,
      });

      const rows = response.data.values ?? [];
      const parsed = rows
        .map((row) => sheetRowToApplication(row.map(String)))
        .filter((item): item is StudentApplication => item !== null);

      if (parsed.length === 0) {
        return this.fallbackDemo.listApplications();
      }

      return parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (error) {
      console.warn(
        "[GoogleSheetsRepository] Unable to read applications range; falling back to demo data:",
        error instanceof Error ? error.message : error,
      );
      return this.fallbackDemo.listApplications();
    }
  }

  async createApplication(input: CreateApplicationInput): Promise<StudentApplication> {
    const config = getGoogleSheetsConfig();
    if (!config.writeEnabled || !isGoogleOAuthConfigured(config)) {
      return this.fallbackDemo.createApplication(input);
    }

    const relatedResearch = input.researchId ? await this.getResearchById(input.researchId) : null;
    const preferredLab = input.preferredLabId
      ? LABORATORIES.find((lab) => lab.id === input.preferredLabId) ?? null
      : null;

    const application: StudentApplication = {
      id: generateEntityId("APP"),
      applicationType: input.applicationType,
      researchId: relatedResearch?.id ?? null,
      researchTitle: relatedResearch?.title ?? null,
      labId: relatedResearch?.labId ?? preferredLab?.id ?? null,
      labName: relatedResearch?.labName ?? preferredLab?.name ?? "Любая подходящая лаборатория",
      supervisorName: relatedResearch?.supervisorName ?? null,
      studentFullName: input.studentFullName,
      studentEmail: input.studentEmail,
      universityType: input.universityType,
      universityName:
        input.universityType === "innopolis" ? "Университет Иннополис" : input.universityName,
      educationLevel: input.educationLevel,
      studentTrack: input.studentTrack,
      currentResearchInfo: input.currentResearchInfo ?? "",
      skills: input.skills,
      motivation: input.motivation,
      links: input.links ?? "",
      status: "new",
      createdAt: new Date().toISOString(),
    };

    const sheets = getGoogleSheetsClient();
    await sheets.spreadsheets.values.append({
      spreadsheetId: config.spreadsheetId,
      range: config.applicationsRange,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [applicationToSheetRow(application)],
      },
    });

    return application;
  }
}
