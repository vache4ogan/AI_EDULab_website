import { LABORATORIES, SEED_APPLICATIONS, SEED_RESEARCH_ITEMS } from "@/lib/data/seed";
import {
  filterPublicResearch,
  ResearchRepository,
  StorageStatus,
  toPublicResearchItem,
} from "@/lib/storage/repository";
import {
  CreateApplicationInput,
  CreateResearchInput,
  PublicResearchItem,
  ResearchFilterParams,
  ResearchItem,
  StudentApplication,
} from "@/lib/types/domain";
import { generateEntityId } from "@/lib/utils";
import { getGoogleSheetsConfig, isGoogleOAuthConfigured } from "@/lib/storage/google-sheets-client";

/**
 * In-memory demo repository preloaded with realistic Innopolis University lab data.
 * Used while the final Google Sheets structure is being approved and for local demos.
 */
export class DemoRepository implements ResearchRepository {
  private researchItems: ResearchItem[];
  private applications: StudentApplication[];

  constructor() {
    this.researchItems = [...SEED_RESEARCH_ITEMS];
    this.applications = [...SEED_APPLICATIONS];
  }

  getStorageStatus(): StorageStatus {
    const sheetsConfig = getGoogleSheetsConfig();
    return {
      mode: "demo",
      writeEnabled: false,
      spreadsheetConfigured: Boolean(sheetsConfig.spreadsheetId),
      oauthConfigured: isGoogleOAuthConfigured(sheetsConfig),
    };
  }

  async listPublicResearch(filters?: ResearchFilterParams): Promise<PublicResearchItem[]> {
    const publicItems = this.researchItems
      .filter((item) => item.isPublic)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublicResearchItem);

    return filterPublicResearch(publicItems, filters);
  }

  async listAllResearch(): Promise<ResearchItem[]> {
    return [...this.researchItems].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getResearchById(id: string): Promise<ResearchItem | null> {
    return this.researchItems.find((item) => item.id === id) ?? null;
  }

  async getPublicResearchById(id: string): Promise<PublicResearchItem | null> {
    const found = this.researchItems.find((item) => item.id === id && item.isPublic);
    return found ? toPublicResearchItem(found) : null;
  }

  async createResearch(input: CreateResearchInput): Promise<ResearchItem> {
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

    this.researchItems.unshift(newItem);
    return newItem;
  }

  async listApplications(): Promise<StudentApplication[]> {
    return [...this.applications].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createApplication(input: CreateApplicationInput): Promise<StudentApplication> {
    const relatedResearch =
      input.applicationType === "project" && input.researchId
        ? await this.getPublicResearchById(input.researchId)
        : null;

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

    this.applications.unshift(application);
    return application;
  }
}
