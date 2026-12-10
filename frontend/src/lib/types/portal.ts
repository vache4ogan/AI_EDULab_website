export type ItemAvailabilityStatus = "free" | "taken";

export type StudentProgramType = "bachelor" | "master" | "phd";

export const PROGRAM_TYPE_LABELS: Record<StudentProgramType, string> = {
  bachelor: "Бакалавриат",
  master: "Магистратура",
  phd: "Аспирантура",
};

export const INNOPOLIS_PROGRAMS_BY_TYPE: Record<StudentProgramType, string[]> = {
  bachelor: [
    "Анализ данных и искусственный интеллект (AI)",
    "Инженерия информационных систем (CS)",
    "Робототехника",
    "Информатика и вычислительная техника (онлайн)",
    "Анализ данных и искусственный интеллект (онлайн)",
    "Другая программа бакалавриата",
  ],
  master: [
    "Искусственный интеллект и инженерия данных (AI&DE)",
    "Управление разработкой программного обеспечения (SE)",
    "Робототехника и компьютерное зрение (R&CV)",
    "Информационная безопасность",
    "Технологическое предпринимательство",
    "Программная инженерия (онлайн)",
    "Другая программа магистратуры",
  ],
  phd: [
    "1.2.1. Искусственный интеллект и машинное обучение",
    "2.3.5. Математическое и программное обеспечение вычислительных систем",
    "2.3.1. Системный анализ, управление и обработка информации",
    "2.5.4. Роботы, мехатроника и робототехнические системы",
    "Другая программа аспирантуры",
  ],
};

export const STUDY_YEARS_BY_TYPE: Record<StudentProgramType, string[]> = {
  bachelor: ["1", "2", "3", "4"],
  master: ["1", "2"],
  phd: ["1", "2", "3"],
};

export interface StudentClaim {
  studentFullName: string;
  studentEmail: string;
  studentTelegram: string;
  university: string;
  educationLevel: string;
  programType: StudentProgramType | string;
  studyProgram: string;
  studyYear: string;
  comment: string;
  claimedAt: string;
}

export interface PublicStudentTask {
  id: string;
  externalId?: string;
  source: "backlog" | "faculty";
  title: string;
  description: string;
  expectedResult: string;
  additionalInfo: string;
  contour: string;
  targetAudience: string;
  portfolioStatus: string;
  complexity: string;
  timeline: string;
  supervisorName: string;
  status: ItemAvailabilityStatus;
  takenAt?: string;
  canResubmit?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FacultyTask extends PublicStudentTask {
  claimedBy?: StudentClaim;
}

export interface PublicStudentTopic {
  id: string;
  externalId?: string;
  title: string;
  direction: string;
  potentialSupervisors: string;
  relatedTasks: string;
  specialtyCode: string;
  description: string;
  expectedResult: string;
  status: ItemAvailabilityStatus;
  takenAt?: string;
  canResubmit?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FacultyTopic extends PublicStudentTopic {
  claimedBy?: StudentClaim;
}

export type PaperSubmissionStatus =
  | "planned"
  | "drafting"
  | "submitted"
  | "under_review"
  | "accepted"
  | "published";

export const PAPER_STATUS_LABELS: Record<PaperSubmissionStatus, string> = {
  planned: "Планируется",
  drafting: "В работе",
  submitted: "Подана",
  under_review: "На рецензировании",
  accepted: "Принята",
  published: "Опубликована",
};

export interface PlannedPaper {
  id: string;
  submissionStatus: PaperSubmissionStatus;
  submissionDate: string;
  publicationDate: string;
  authors: string;
  title: string;
  journal: string;
  authorTelegram: string;
  supervisorName: string;
  supervisorTelegram: string;
  paymentRequired: boolean;
  paymentAmount: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type GraduateDegreeLevel = "master" | "phd";

export const GRADUATE_DEGREE_LABELS: Record<GraduateDegreeLevel, string> = {
  master: "Магистратура",
  phd: "Аспирантура",
};

export interface GraduateStudent {
  id: string;
  fullName: string;
  degreeLevel: GraduateDegreeLevel;
  studyProgram: string;
  thesisTopic: string;
  supervisorName: string;
  researchDirection: string;
  specialtyCode: string;
  expectedDefense: string;
  contact: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface FacultyDirection {
  id: string;
  facultyName: string;
  facultyRole: string;
  directionName: string;
  keywords: string;
  description: string;
  relatedProjects: string;
  contact: string;
  createdAt: string;
  updatedAt: string;
}

export interface FacultyWorkspace {
  papers: PlannedPaper[];
  graduates: GraduateStudent[];
  directions: FacultyDirection[];
  tasks: FacultyTask[];
  topics: FacultyTopic[];
}

export interface StudentTasksResponse {
  free: PublicStudentTask[];
  taken: PublicStudentTask[];
  total: number;
}

export interface StudentTopicsResponse {
  free: PublicStudentTopic[];
  taken: PublicStudentTopic[];
  total: number;
}
