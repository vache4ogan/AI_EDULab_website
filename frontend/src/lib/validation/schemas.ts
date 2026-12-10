import { z } from "zod";
import { LABORATORIES } from "@/lib/data/seed";
import { RESEARCH_EXTRA_FIELDS } from "@/lib/forms/research-form-config";

const VALID_LAB_IDS = new Set(LABORATORIES.map((lab) => lab.id));
const EXTRA_FIELD_MAP = new Map(RESEARCH_EXTRA_FIELDS.map((f) => [f.key, f]));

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

export const publicResearchQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  labId: z
    .string()
    .trim()
    .refine((v) => v === "all" || VALID_LAB_IDS.has(v), "Неизвестная лаборатория")
    .optional(),
  category: z.union([researchCategorySchema, z.literal("all")]).optional(),
  direction: z.string().trim().max(120).optional(),
  audience: z.union([targetAudienceSchema, z.literal("all")]).optional(),
  onlyOpen: z.boolean().optional(),
});

export const createResearchSchema = z
  .object({
    labId: z
      .string()
      .min(1, "Выберите лабораторию")
      .refine((v) => VALID_LAB_IDS.has(v), "Выберите существующую лабораторию"),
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
      .max(500, "Слишком длинный список навыков")
      .refine(
        (val) =>
          val
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean).length >= 1,
        "Укажите хотя бы один навык",
      ),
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
    takenInDevelopment: z.boolean(),
    isPublic: z.boolean(),
    status: researchStatusSchema,
    customFields: z.record(z.string(), z.string().max(400)).optional(),
    /** Honeypot field — must stay empty */
    website: z.string().max(0).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.customFields) return;
    for (const [key, rawVal] of Object.entries(data.customFields)) {
      const value = rawVal.trim();
      if (!value) continue;
      const config = EXTRA_FIELD_MAP.get(key);
      if (!config) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["customFields", key],
          message: "Неподдерживаемое дополнительное поле",
        });
        continue;
      }
      if (config.type === "url") {
        try {
          const parsedUrl = new URL(value);
          if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
            throw new Error("Invalid protocol");
          }
        } catch {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["customFields", key],
            message: "Введите корректную ссылку (http:// или https://)",
          });
        }
      }
    }
  });

export type CreateResearchFormValues = z.infer<typeof createResearchSchema>;

export const universityTypeSchema = z.enum(["innopolis", "external"]);

export const educationLevelSchema = z.enum(["bachelor", "master", "phd", "other"]);

export const studentTrackSchema = z.enum(["newcomer", "already_researching"]);

export const applicationTypeSchema = z.enum(["project", "general", "ongoing_research"]);

export const createApplicationSchema = z
  .object({
    applicationType: applicationTypeSchema,
    researchId: z.string().trim().max(64).nullable().optional(),
    preferredLabId: z
      .string()
      .trim()
      .refine((v) => v === "" || VALID_LAB_IDS.has(v), "Неизвестная лаборатория")
      .nullable()
      .optional(),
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
    studentTelegram: z.string().trim().min(2, "Укажите ваш контакт в Telegram").max(160),
    educationProgram: z.string().trim().min(2, "Укажите вашу программу обучения").max(160),
    course: z.string().trim().min(1, "Укажите ваш курс").max(32),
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
    if (data.applicationType === "project" && !data.researchId?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["researchId"],
        message: "Не указан идентификатор исследования",
      });
    }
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
