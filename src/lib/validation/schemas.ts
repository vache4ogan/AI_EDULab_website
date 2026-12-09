import { z } from "zod";

export const researchCategorySchema = z.enum([
  "research",
  "paper",
  "thesis",
  "conference",
  "student_task",
]);

export const researchStatusSchema = z.enum([
  "active",
  "planned",
  "recruiting",
  "completed",
]);

export const targetAudienceSchema = z.enum(["innopolis", "external", "both"]);

export const createResearchSchema = z.object({
  labId: z.string().min(1, "Выберите лабораторию"),
  category: researchCategorySchema,
  title: z
    .string()
    .trim()
    .min(6, "Введите название не короче 6 символов")
    .max(180, "Название слишком длинное (макс. 180 символов)"),
  shortSummary: z
    .string()
    .trim()
    .min(15, "Добавьте краткое описание (минимум 15 символов)")
    .max(320, "Краткое описание не должно превышать 320 символов"),
  description: z
    .string()
    .trim()
    .min(30, "Опишите исследование подробнее (минимум 30 символов)")
    .max(4000, "Описание не должно превышать 4000 символов"),
  researchDirection: z
    .string()
    .trim()
    .min(2, "Укажите направление исследования")
    .max(120, "Слишком длинное название направления"),
  supervisorName: z
    .string()
    .trim()
    .min(3, "Укажите ФИО преподавателя / научного руководителя")
    .max(120, "Слишком длинное ФИО"),
  supervisorRole: z
    .string()
    .trim()
    .min(2, "Укажите должность или роль")
    .max(120, "Слишком длинное название должности"),
  supervisorContact: z
    .string()
    .trim()
    .min(4, "Укажите контактную информацию (email или Telegram)")
    .max(160, "Слишком длинная строка контакта"),
  requiredHelp: z
    .string()
    .trim()
    .min(5, "Опишите, какая помощь или роль требуется")
    .max(1500, "Слишком длинное описание требуемой помощи"),
  requiredSkillsText: z
    .string()
    .trim()
    .min(2, "Укажите ключевые навыки через запятую")
    .max(500, "Слишком длинный список навыков"),
  expectedOutcomes: z
    .string()
    .trim()
    .min(5, "Укажите ожидаемые результаты (статья, ВКР, прототип и т.д.)")
    .max(1000, "Слишком длинное описание результатов"),
  timeline: z
    .string()
    .trim()
    .min(2, "Укажите ориентировочные сроки")
    .max(120, "Слишком длинное описание сроков"),
  targetAudience: targetAudienceSchema,
  isOpenForStudents: z.boolean(),
  isPublic: z.boolean(),
  status: researchStatusSchema,
  customFields: z.record(z.string(), z.string()).optional(),
  /** Honeypot field — must stay empty */
  website: z.string().max(0).optional(),
});

export type CreateResearchFormValues = z.infer<typeof createResearchSchema>;

export const universityTypeSchema = z.enum(["innopolis", "external"]);

export const educationLevelSchema = z.enum(["bachelor", "master", "phd", "other"]);

export const studentTrackSchema = z.enum(["newcomer", "already_researching"]);

export const applicationTypeSchema = z.enum(["project", "general", "ongoing_research"]);

export const createApplicationSchema = z
  .object({
    applicationType: applicationTypeSchema,
    researchId: z.string().nullable().optional(),
    preferredLabId: z.string().nullable().optional(),
    studentFullName: z
      .string()
      .trim()
      .min(3, "Укажите ваши ФИО")
      .max(120, "Слишком длинное ФИО"),
    studentEmail: z
      .string()
      .trim()
      .email("Введите корректный адрес электронной почты")
      .max(160, "Слишком длинный email"),
    universityType: universityTypeSchema,
    universityName: z.string().trim().max(160, "Слишком длинное название вуза"),
    educationLevel: educationLevelSchema,
    studentTrack: studentTrackSchema,
    currentResearchInfo: z
      .string()
      .trim()
      .max(2000, "Слишком длинное описание текущего исследования")
      .optional(),
    skills: z
      .string()
      .trim()
      .min(4, "Укажите ваши ключевые навыки и стек")
      .max(1000, "Слишком длинный список навыков"),
    motivation: z
      .string()
      .trim()
      .min(15, "Расскажите коротко о вашей мотивации (минимум 15 символов)")
      .max(2500, "Слишком длинный текст мотивации"),
    links: z
      .string()
      .trim()
      .max(500, "Слишком длинное поле ссылок")
      .optional(),
    /** Honeypot field — must remain empty */
    website: z.string().max(0).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.universityType === "external" && data.universityName.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["universityName"],
        message: "Укажите название вашего университета",
      });
    }
    if (
      data.studentTrack === "already_researching" &&
      data.applicationType === "ongoing_research" &&
      (data.currentResearchInfo?.trim().length ?? 0) < 10
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["currentResearchInfo"],
        message: "Опишите тему или статус вашего текущего исследования (минимум 10 символов)",
      });
    }
  });

export type CreateApplicationFormValues = z.infer<typeof createApplicationSchema>;

export const facultyLoginSchema = z.object({
  password: z.string().min(1, "Введите пароль доступа"),
});
