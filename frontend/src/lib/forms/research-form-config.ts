import type { ResearchCategory } from "@/lib/types/domain";

export interface ExtensibleFieldConfig {
  key: string;
  label: string;
  placeholder?: string;
  helperText?: string;
  type: "text" | "url" | "textarea";
  required?: boolean;
  /** Optional: show field only for specific research categories */
  categories?: ResearchCategory[];
}

export const RESEARCH_EXTRA_FIELDS: ExtensibleFieldConfig[] = [
  {
    key: "targetVenue",
    label: "Целевая конференция / журнал",
    placeholder: "Например: AIED 2027, NeurIPS, EMNLP, IEEE TLT",
    helperText: "Укажите планируемую площадку публикации, если актуально.",
    type: "text",
    categories: ["research", "paper", "conference"],
  },
  {
    key: "degreeLevel",
    label: "Уровень ВКР",
    placeholder: "Например: Магистратура (MSc) / Аспирантура (PhD)",
    helperText: "Уточните, для каких программ подходит тема.",
    type: "text",
    categories: ["thesis"],
  },
  {
    key: "fundingSource",
    label: "Грант / источник финансирования (опционально)",
    placeholder: "Например: РНФ, внутренний грант лаборатории",
    type: "text",
  },
  {
    key: "externalMaterialsUrl",
    label: "Ссылка на описание / презентацию / репозиторий (опционально)",
    placeholder: "https://...",
    type: "url",
  },
  { key: "taskComplexity", label: "Сложность", type: "text", categories: ["student_task"] },
  { key: "taskReuse", label: "Переиспользование", type: "text", categories: ["student_task"] },
  { key: "taskPortfolio", label: "Статус портфеля", type: "text", categories: ["student_task"] },
  { key: "taskScope", label: "Контур", type: "text", categories: ["student_task"] },
  { key: "paperStatus", label: "Статус подачи", type: "text", categories: ["paper"] },
  { key: "paperSubmitted", label: "Дата подачи", type: "text", categories: ["paper"] },
  { key: "paperPublication", label: "Дата публикации", type: "text", categories: ["paper"] },
  { key: "paperAuthors", label: "Авторы", type: "text", categories: ["paper"] },
  { key: "paperAuthorContact", label: "Контакт автора в Telegram", type: "text", categories: ["paper"] },
  { key: "paperFee", label: "Требуется ли оплата", type: "text", categories: ["paper"] },
  { key: "paperFeeAmount", label: "Сумма оплаты", type: "text", categories: ["paper"] },
  { key: "graduateName", label: "ФИО магистранта или аспиранта", type: "text", categories: ["thesis"] },
  { key: "graduateTelegram", label: "Контакт магистранта или аспиранта в Telegram", type: "text", categories: ["thesis"] },
  { key: "relatedTasks", label: "Связанные задачи", type: "text", categories: ["research"] },
  { key: "specialtyCode", label: "Код научной специальности", type: "text", categories: ["research"] },
];
