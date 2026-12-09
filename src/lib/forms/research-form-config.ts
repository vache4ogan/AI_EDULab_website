/**
 * Declarative schema for extensible custom fields on the faculty submission form.
 *
 * When the final Google Sheets column structure is approved, new columns can be
 * added here and mapped in `src/lib/storage/sheets-mapper.ts` without rewriting
 * form components or API routes.
 */
export interface ExtensibleFieldConfig {
  key: string;
  label: string;
  placeholder: string;
  helperText?: string;
  type: "text" | "url" | "textarea";
  required?: boolean;
  /** Optional: show field only for specific research categories */
  categories?: Array<"research" | "paper" | "thesis" | "conference" | "student_task">;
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
];
