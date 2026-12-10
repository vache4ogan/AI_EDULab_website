export type ResearchCategory =
  | "research"
  | "paper"
  | "thesis"
  | "conference"
  | "student_task";

export type ResearchStatus = "active" | "planned" | "recruiting" | "completed";

export type TargetAudience = "innopolis" | "external" | "both";

export type UniversityType = "innopolis" | "external";

export type EducationLevel = "bachelor" | "master" | "phd" | "other";

export type StudentTrack = "newcomer" | "already_researching";

export type ApplicationType = "project" | "general" | "ongoing_research";

export type ApplicationStatus = "new" | "in_review" | "accepted" | "rejected";

export interface Laboratory {
  id: string;
  name: string;
  shortName: string;
  focusArea: string;
  isInitiator?: boolean;
}

export interface ResearchItem {
  id: string;
  labId: string;
  labName: string;
  category: ResearchCategory;
  title: string;
  shortSummary: string;
  description: string;
  researchDirection: string;
  supervisorName: string;
  supervisorRole: string;
  supervisorContact: string;
  requiredHelp: string;
  requiredSkills: string[];
  expectedOutcomes: string;
  timeline: string;
  targetAudience: TargetAudience;
  isOpenForStudents: boolean;
  isPublic: boolean;
  status: ResearchStatus;
  createdAt: string;
  updatedAt: string;
  /** Extensible key-value map for additional columns once Google Sheet schema is finalized */
  customFields?: Record<string, string>;
}

/**
 * Sanitized projection exposed to the public student catalog.
 * Private internal notes and direct supervisor contacts are omitted on public endpoints.
 */
export interface PublicResearchItem {
  id: string;
  labId: string;
  labName: string;
  category: ResearchCategory;
  title: string;
  shortSummary: string;
  description: string;
  researchDirection: string;
  supervisorName: string;
  supervisorRole: string;
  requiredHelp: string;
  requiredSkills: string[];
  expectedOutcomes: string;
  timeline: string;
  targetAudience: TargetAudience;
  isOpenForStudents: boolean;
  status: ResearchStatus;
  createdAt: string;
  customFields?: Record<string, string>;
}

export interface CreateResearchInput {
  takenInDevelopment?: boolean;
  labId: string;
  category: ResearchCategory;
  title: string;
  shortSummary: string;
  description: string;
  researchDirection: string;
  supervisorName: string;
  supervisorRole: string;
  supervisorContact: string;
  requiredHelp: string;
  requiredSkills: string[];
  expectedOutcomes: string;
  timeline: string;
  targetAudience: TargetAudience;
  isOpenForStudents: boolean;
  isPublic: boolean;
  status: ResearchStatus;
  customFields?: Record<string, string>;
}

export interface StudentApplication {
  id: string;
  applicationType: ApplicationType;
  researchId: string | null;
  researchTitle: string | null;
  labId: string | null;
  labName: string | null;
  supervisorName: string | null;
  studentFullName: string;
  studentEmail: string;
  studentTelegram?: string;
  educationProgram?: string;
  course?: string;
  universityType: UniversityType;
  universityName: string;
  educationLevel: EducationLevel;
  studentTrack: StudentTrack;
  currentResearchInfo: string;
  skills: string;
  motivation: string;
  links: string;
  status: ApplicationStatus;
  createdAt: string;
}

export interface CreateApplicationInput {
  applicationType: ApplicationType;
  researchId?: string | null;
  preferredLabId?: string | null;
  studentFullName: string;
  studentEmail: string;
  studentTelegram?: string;
  educationProgram?: string;
  course?: string;
  universityType: UniversityType;
  universityName: string;
  educationLevel: EducationLevel;
  studentTrack: StudentTrack;
  currentResearchInfo?: string;
  skills: string;
  motivation: string;
  links?: string;
}

export interface ResearchFilterParams {
  q?: string;
  labId?: string;
  category?: ResearchCategory | "all";
  direction?: string;
  audience?: TargetAudience | "all";
  onlyOpen?: boolean;
}

export const STUDENT_JOIN_LABELS: Partial<Record<ResearchCategory, string>> = {
  student_task: "Делать",
  research: "Исследовать",
};

export const RESEARCH_CATEGORY_LABELS: Record<ResearchCategory, string> = {
  research: "Исследование",
  paper: "Научная статья",
  thesis: "Тема ВКР (MSc / PhD)",
  conference: "Научная конференция",
  student_task: "Задача для студентов",
};

export const RESEARCH_STATUS_LABELS: Record<ResearchStatus, string> = {
  recruiting: "Идёт набор",
  active: "В работе",
  planned: "Планируется",
  completed: "Завершено",
};

export const TARGET_AUDIENCE_LABELS: Record<TargetAudience, string> = {
  both: "Иннополис и внешние вузы",
  innopolis: "Только Университет Иннополис",
  external: "Внешние университеты",
};

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  bachelor: "Бакалавриат",
  master: "Магистратура",
  phd: "Аспирантура (PhD)",
  other: "Другое / Выпускник",
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  new: "Новая",
  in_review: "На рассмотрении",
  accepted: "Принята",
  rejected: "Отклонена",
};

export const STUDENT_TRACK_LABELS: Record<StudentTrack, string> = {
  newcomer: "Хочу присоединиться к исследованию",
  already_researching: "Уже веду научную работу",
};
