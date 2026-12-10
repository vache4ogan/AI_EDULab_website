"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, ChevronDown, Loader2, PlusCircle } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { LABORATORIES, RESEARCH_DIRECTIONS } from "@/lib/data/seed";
import { RESEARCH_EXTRA_FIELDS } from "@/lib/forms/research-form-config";
import {
  RESEARCH_CATEGORY_LABELS,
  RESEARCH_STATUS_LABELS,
  STUDENT_JOIN_LABELS,
  ResearchCategory,
  ResearchItem,
  ResearchStatus,
  TARGET_AUDIENCE_LABELS,
  TargetAudience,
} from "@/lib/types/domain";
import { CreateResearchFormValues, createResearchSchema } from "@/lib/validation/schemas";

interface ResearchSubmissionFormProps {
  onCreated: (item: ResearchItem) => void;
}

export function ResearchSubmissionForm({ onCreated }: ResearchSubmissionFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [lastCreatedId, setLastCreatedId] = useState<string | null>(null);
  const [showExtraFields, setShowExtraFields] = useState(false);

  const form = useForm<CreateResearchFormValues>({
    resolver: zodResolver(createResearchSchema),
    mode: "onBlur",
    defaultValues: {
      labId: "lab-ai-edu",
      category: "research",
      title: "",
      shortSummary: "",
      description: "",
      researchDirection: RESEARCH_DIRECTIONS[0],
      supervisorName: "",
      supervisorRole: "",
      supervisorContact: "",
      requiredHelp: "",
      requiredSkillsText: "",
      expectedOutcomes: "",
      timeline: "",
      targetAudience: "both",
      isOpenForStudents: true,
      takenInDevelopment: false,
      isPublic: true,
      status: "recruiting",
      customFields: {},
      website: "",
    },
  });

  const selectedCategory = useWatch({ control: form.control, name: "category" });
  const supportsApplications = Boolean(STUDENT_JOIN_LABELS[selectedCategory]);
  const isPublic = useWatch({ control: form.control, name: "isPublic" });
  const isOpenForStudents = useWatch({ control: form.control, name: "isOpenForStudents" });

  const visibleExtraFields = RESEARCH_EXTRA_FIELDS.filter(
    (field) => !field.categories || field.categories.includes(selectedCategory),
  );

  const onSubmit = async (values: CreateResearchFormValues) => {
    setServerError(null);
    setLastCreatedId(null);

    const visibleKeys = new Set(visibleExtraFields.map((f) => f.key));
    const filteredCustomFields: Record<string, string> = {};
    if (values.customFields) {
      for (const [k, v] of Object.entries(values.customFields)) {
        if (visibleKeys.has(k) && v.trim()) {
          filteredCustomFields[k] = v.trim();
        }
      }
    }

    try {
      const response = await fetch("/api/faculty/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          customFields: filteredCustomFields,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = data.error || "Не удалось сохранить запись.";
        setServerError(message);
        toast.error(message);
        return;
      }

      const createdItem = data.item as ResearchItem;
      onCreated(createdItem);
      setLastCreatedId(createdItem.id);
      toast.success(`Запись ${createdItem.id} сохранена`);
      form.reset({
        ...form.getValues(),
        title: "",
        takenInDevelopment: false,
        shortSummary: "",
        description: "",
        requiredHelp: "",
        requiredSkillsText: "",
        expectedOutcomes: "",
        timeline: "",
        customFields: {},
        website: "",
      });
    } catch {
      const message = "Сетевая ошибка при сохранении записи.";
      setServerError(message);
      toast.error(message);
    }
  };

  return (
    <Card className="border-slate-200">
      <CardHeader>
        <CardTitle className="text-lg">Новая научная запись</CardTitle>
        <CardDescription>
          Опубликуйте исследование, статью, тему ВКР или задачу — запись сразу появится в реестре.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {lastCreatedId && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900"
          >
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <div>
              Запись сохранена (<span className="font-mono font-semibold">{lastCreatedId}</span>).
            </div>
          </div>
        )}

        <form
          onSubmit={form.handleSubmit(onSubmit, () => setLastCreatedId(null))}
          noValidate
          className="space-y-6"
        >
          {/* Honeypot */}
          <div className="sr-only-honeypot" aria-hidden="true">
            <label htmlFor="res-website">Website</label>
            <input
              id="res-website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              {...form.register("website")}
            />
          </div>

          {/* Section 1: Lab & Category */}
          <fieldset className="space-y-4">
            <legend className="text-sm font-medium text-slate-900">
              Лаборатория и тип активности
            </legend>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="labId">
                  Лаборатория <span className="text-red-600">*</span>
                </Label>
                <Select id="labId" {...form.register("labId")}>
                  {LABORATORIES.map((lab) => (
                    <option key={lab.id} value={lab.id}>
                      {lab.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="category">
                  Тип записи <span className="text-red-600">*</span>
                </Label>
                <Select id="category" {...form.register("category")}>
                  {(Object.keys(RESEARCH_CATEGORY_LABELS) as ResearchCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {RESEARCH_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="researchDirection">
                  Научное направление <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="researchDirection"
                  list="directions-list"
                  placeholder="Выберите или введите направление"
                  aria-invalid={Boolean(form.formState.errors.researchDirection)}
                  {...form.register("researchDirection")}
                />
                <datalist id="directions-list">
                  {RESEARCH_DIRECTIONS.map((dir) => (
                    <option key={dir} value={dir} />
                  ))}
                </datalist>
                {form.formState.errors.researchDirection && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.researchDirection.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="status">Статус</Label>
                <Select id="status" {...form.register("status")}>
                  {(Object.keys(RESEARCH_STATUS_LABELS) as ResearchStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {RESEARCH_STATUS_LABELS[st]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            {selectedCategory === "student_task" && (
              <div className="flex items-center gap-2">
                <input
                  id="takenInDevelopment"
                  type="checkbox"
                  className="size-4 accent-emerald-700"
                  {...form.register("takenInDevelopment")}
                />
                <Label htmlFor="takenInDevelopment">Взяли в разработку</Label>
              </div>
            )}
          </fieldset>

          {/* Section 2: Supervisor */}
          <fieldset className="space-y-4 border-t border-slate-100 pt-5">
            <legend className="text-sm font-medium text-slate-900">
              Ответственный преподаватель
            </legend>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="supervisorName">
                  ФИО <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="supervisorName"
                  autoComplete="name"
                  placeholder="Иванов Сергей Петрович"
                  aria-invalid={Boolean(form.formState.errors.supervisorName)}
                  {...form.register("supervisorName")}
                />
                {form.formState.errors.supervisorName && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.supervisorName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="supervisorRole">
                  Должность / роль <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="supervisorRole"
                  placeholder="Доцент, руководитель группы"
                  aria-invalid={Boolean(form.formState.errors.supervisorRole)}
                  {...form.register("supervisorRole")}
                />
                {form.formState.errors.supervisorRole && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.supervisorRole.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="supervisorContact">
                  Контакт (не публикуется) <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="supervisorContact"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="name@innopolis.university / @tg"
                  aria-invalid={Boolean(form.formState.errors.supervisorContact)}
                  {...form.register("supervisorContact")}
                />
                {form.formState.errors.supervisorContact && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.supervisorContact.message}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Section 3: Description & Requirements */}
          <fieldset className="space-y-4 border-t border-slate-100 pt-5">
            <legend className="text-sm font-medium text-slate-900">
              Описание и задачи для студентов
            </legend>

            <div className="space-y-1.5">
              <Label htmlFor="title">
                Название исследования / статьи / задачи <span className="text-red-600">*</span>
              </Label>
              <Input
                id="title"
                placeholder="Например: Разработка адаптивного ИИ-тьютора для курсов по программированию"
                aria-invalid={Boolean(form.formState.errors.title)}
                {...form.register("title")}
              />
              {form.formState.errors.title && (
                <p className="text-xs text-red-600">{form.formState.errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="shortSummary">
                Краткое резюме для карточки каталога <span className="text-red-600">*</span>
              </Label>
              <Textarea
                id="shortSummary"
                rows={2}
                placeholder="1–2 предложения, которые студент увидит в карточке каталога."
                aria-invalid={Boolean(form.formState.errors.shortSummary)}
                {...form.register("shortSummary")}
              />
              {form.formState.errors.shortSummary && (
                <p className="text-xs text-red-600">
                  {form.formState.errors.shortSummary.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="description">
                Подробное описание <span className="text-red-600">*</span>
              </Label>
              <Textarea
                id="description"
                rows={4}
                placeholder="Постановка задачи, научная новизна, используемые данные и методы..."
                aria-invalid={Boolean(form.formState.errors.description)}
                {...form.register("description")}
              />
              {form.formState.errors.description && (
                <p className="text-xs text-red-600">
                  {form.formState.errors.description.message}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="requiredHelp">
                  Необходимая помощь от студентов <span className="text-red-600">*</span>
                </Label>
                <Textarea
                  id="requiredHelp"
                  rows={3}
                  placeholder="Эксперименты, сбор и разметка данных, реализация прототипа, соавторство..."
                  aria-invalid={Boolean(form.formState.errors.requiredHelp)}
                  {...form.register("requiredHelp")}
                />
                {form.formState.errors.requiredHelp && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.requiredHelp.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="expectedOutcomes">
                  Ожидаемые результаты <span className="text-red-600">*</span>
                </Label>
                <Textarea
                  id="expectedOutcomes"
                  rows={3}
                  placeholder="Публикация уровня A/B, защита ВКР, открытый датасет, внедрение..."
                  aria-invalid={Boolean(form.formState.errors.expectedOutcomes)}
                  {...form.register("expectedOutcomes")}
                />
                {form.formState.errors.expectedOutcomes && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.expectedOutcomes.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="timeline">
                  Сроки / период <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="timeline"
                  placeholder="Например: 3–6 месяцев"
                  aria-invalid={Boolean(form.formState.errors.timeline)}
                  {...form.register("timeline")}
                />
                {form.formState.errors.timeline && (
                  <p className="text-xs text-red-600">{form.formState.errors.timeline.message}</p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="targetAudience">Для каких студентов</Label>
                <Select id="targetAudience" {...form.register("targetAudience")}>
                  {(Object.keys(TARGET_AUDIENCE_LABELS) as TargetAudience[]).map((aud) => (
                    <option key={aud} value={aud}>
                      {TARGET_AUDIENCE_LABELS[aud]}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-1">
                <Label htmlFor="requiredSkillsText">
                  Навыки (через запятую) <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="requiredSkillsText"
                  placeholder="Python, PyTorch, NLP, LaTeX"
                  aria-invalid={Boolean(form.formState.errors.requiredSkillsText)}
                  {...form.register("requiredSkillsText")}
                />
                {form.formState.errors.requiredSkillsText && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.requiredSkillsText.message}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          {/* Collapsible Extra Fields */}
          {visibleExtraFields.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowExtraFields((prev) => !prev)}
                aria-expanded={showExtraFields}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-950 cursor-pointer"
              >
                <ChevronDown
                  className={`h-4 w-4 text-slate-400 transition-transform ${
                    showExtraFields ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
                Дополнительные поля
              </button>

              {showExtraFields && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {visibleExtraFields.map((field) => (
                    <div key={field.key} className="space-y-1.5">
                      <Label htmlFor={`extra-${field.key}`}>
                        {field.label.replace(/\s*\(опционально\)/i, "")}
                      </Label>
                      {field.type === "textarea" ? (
                        <Textarea
                          id={`extra-${field.key}`}
                          rows={2}
                          placeholder={field.placeholder}
                          {...form.register(`customFields.${field.key}`)}
                        />
                      ) : (
                        <Input
                          id={`extra-${field.key}`}
                          type={field.type === "url" ? "url" : "text"}
                          placeholder={field.placeholder}
                          {...form.register(`customFields.${field.key}`)}
                        />
                      )}
                      {field.helperText && (
                        <p className="text-xs text-slate-500">{field.helperText}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Visibility & Student Access */}
          <fieldset className="space-y-3 border-t border-slate-100 pt-5">
            <legend className="text-sm font-medium text-slate-900">Доступность и публикация</legend>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
              {supportsApplications && (
                <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div>
                    <Label htmlFor="switch-open-students" className="text-sm font-medium text-slate-900">
                      Открыто для заявок студентов
                    </Label>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {isOpenForStudents
                        ? "Студенты смогут откликнуться на этот проект."
                        : "Кнопка отклика скрыта (информационная запись)."}
                    </p>
                  </div>
                  <Controller
                    control={form.control}
                    name="isOpenForStudents"
                    render={({ field }) => (
                      <Switch
                        id="switch-open-students"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                <div>
                  <Label htmlFor="switch-public" className="text-sm font-medium text-slate-900">
                    Публиковать в каталоге
                  </Label>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {isPublic
                      ? "Запись видна студентам (контакты руководителя скрыты)."
                      : "Черновик — виден только преподавателям."}
                  </p>
                </div>
                <Controller
                  control={form.control}
                  name="isPublic"
                  render={({ field }) => (
                    <Switch
                      id="switch-public"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
              </div>
            </div>
          </fieldset>

          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {serverError}
            </div>
          )}

          <div className="flex justify-end border-t border-slate-200 pt-4">
            <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Сохранение...
                </>
              ) : (
                <>
                  <PlusCircle className="h-4 w-4" aria-hidden="true" />
                  Сохранить запись
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
