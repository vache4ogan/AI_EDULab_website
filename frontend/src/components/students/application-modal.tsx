"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { LABORATORIES } from "@/lib/data/seed";
import {
  ApplicationType,
  EDUCATION_LEVEL_LABELS,
  EducationLevel,
  PublicResearchItem,
} from "@/lib/types/domain";
import {
  CreateApplicationFormValues,
  createApplicationSchema,
} from "@/lib/validation/schemas";

interface ApplicationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: ApplicationType;
  project?: PublicResearchItem | null;
}

interface SubmittedReceipt {
  id: string;
  updated?: boolean;
  researchTitle?: string | null;
  labName?: string | null;
}

export function ApplicationModal({
  open,
  onOpenChange,
  mode,
  project,
}: ApplicationModalProps) {
  const [receipt, setReceipt] = useState<SubmittedReceipt | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<CreateApplicationFormValues>({
    resolver: zodResolver(createApplicationSchema),
    mode: "onBlur",
    defaultValues: {
      applicationType: mode,
      researchId: project?.id ?? null,
      preferredLabId: project?.labId ?? "",
      studentFullName: "",
      studentEmail: "",
      studentTelegram: "",
      educationProgram: "",
      course: "",
      universityType: "innopolis",
      universityName: "",
      educationLevel: "bachelor",
      studentTrack: mode === "ongoing_research" ? "already_researching" : "newcomer",
      currentResearchInfo: "",
      skills: "",
      motivation: "",
      links: "",
      website: "",
    },
  });

  const universityType = useWatch({ control: form.control, name: "universityType" });
  const studentTrack = useWatch({ control: form.control, name: "studentTrack" });

  useEffect(() => {
    if (open) {
      form.reset({
        applicationType: mode,
        researchId: mode === "project" ? (project?.id ?? null) : null,
        preferredLabId: mode === "project" ? (project?.labId ?? "") : "",
        studentFullName: "",
        studentEmail: "",
        studentTelegram: "",
        educationProgram: "",
        course: "",
        universityType: "innopolis",
        universityName: "",
        educationLevel: "bachelor",
        studentTrack: mode === "ongoing_research" ? "already_researching" : "newcomer",
        currentResearchInfo: "",
        skills: "",
        motivation: "",
        links: "",
        website: "",
      });
    }
  }, [open, mode, project, form]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setReceipt(null);
      setServerError(null);
    }
    onOpenChange(nextOpen);
  };

  const onSubmit = async (values: CreateApplicationFormValues) => {
    setServerError(null);
    try {
      const response = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          applicationType: mode,
          researchId: mode === "project" ? (project?.id ?? null) : null,
          universityName:
            values.universityType === "innopolis"
              ? "Университет Иннополис"
              : values.universityName,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = data.error || "Не удалось отправить заявку.";
        setServerError(message);
        toast.error(message);
        return;
      }

      setReceipt({
        id: data.application?.id ?? "APP",
        updated: data.updated,
        researchTitle: data.application?.researchTitle,
        labName: data.application?.labName,
      });
      toast.success(data.updated ? "Заявка обновлена" : "Заявка отправлена");
    } catch {
      const message = "Сетевая ошибка при отправке заявки. Попробуйте снова.";
      setServerError(message);
      toast.error(message);
    }
  };

  const titleText =
    mode === "project" ? "Отклик на проект" : "Заявка на участие в научной работе";

  const descriptionText =
    mode === "project"
      ? "Заявка поступит руководителю выбранного проекта."
      : "Координаторы лабораторий подберут подходящее исследование под ваш профиль.";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{titleText}</DialogTitle>
          <DialogDescription>{descriptionText}</DialogDescription>
        </DialogHeader>

        {receipt ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-6 text-center"
          >
            <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-700" aria-hidden="true" />
            <h3 className="mt-3 text-lg font-semibold text-slate-900">{receipt.updated ? "Заявка обновлена" : "Заявка отправлена"}</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Номер заявки:{" "}
              <span className="rounded bg-white px-2 py-0.5 font-mono font-semibold text-emerald-800 border border-emerald-200">
                {receipt.id}
              </span>
            </p>
            {receipt.researchTitle && (
              <p className="mt-2 text-xs text-slate-600">{receipt.researchTitle}</p>
            )}
            <p className="mt-2 text-xs text-slate-500">
              С вами свяжутся по указанному email после рассмотрения заявки.
            </p>
            <div className="mt-5">
              <Button onClick={() => handleOpenChange(false)}>Готово</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-1 space-y-4">
            {/* Honeypot anti-spam field */}
            <div className="sr-only-honeypot" aria-hidden="true">
              <label htmlFor="app-website">Website</label>
              <input
                id="app-website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                {...form.register("website")}
              />
            </div>

            {mode === "project" && project && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                <p className="text-sm font-medium text-slate-900">{project.title}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {project.labName} · {project.supervisorName}
                </p>
              </div>
            )}

            {mode !== "project" && (
              <div className="space-y-1.5">
                <Label htmlFor="preferredLabId">Лаборатория</Label>
                <Select id="preferredLabId" {...form.register("preferredLabId")}>
                  <option value="">Любая подходящая лаборатория</option>
                  {LABORATORIES.map((lab) => (
                    <option key={lab.id} value={lab.id}>
                      {lab.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="studentFullName">
                  ФИО <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="studentFullName"
                  autoComplete="name"
                  placeholder="Иванов Иван Иванович"
                  aria-invalid={Boolean(form.formState.errors.studentFullName)}
                  aria-describedby={
                    form.formState.errors.studentFullName ? "studentFullName-err" : undefined
                  }
                  {...form.register("studentFullName")}
                />
                {form.formState.errors.studentFullName && (
                  <p id="studentFullName-err" className="text-xs text-red-600">
                    {form.formState.errors.studentFullName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="studentEmail">
                  Email <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="studentEmail"
                  type="email"
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="name@innopolis.university"
                  aria-invalid={Boolean(form.formState.errors.studentEmail)}
                  aria-describedby={
                    form.formState.errors.studentEmail ? "studentEmail-err" : undefined
                  }
                  {...form.register("studentEmail")}
                />
                {form.formState.errors.studentEmail && (
                  <p id="studentEmail-err" className="text-xs text-red-600">
                    {form.formState.errors.studentEmail.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="universityType">
                  Университет <span className="text-red-600">*</span>
                </Label>
                <Select id="universityType" {...form.register("universityType")}>
                  <option value="innopolis">Университет Иннополис</option>
                  <option value="external">Внешний университет</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="educationLevel">
                  Уровень образования <span className="text-red-600">*</span>
                </Label>
                <Select id="educationLevel" {...form.register("educationLevel")}>
                  {(Object.keys(EDUCATION_LEVEL_LABELS) as EducationLevel[]).map((level) => (
                    <option key={level} value={level}>
                      {EDUCATION_LEVEL_LABELS[level]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {([
                { name: "studentTelegram", label: "Контакт в Telegram", placeholder: "@username" },
                { name: "educationProgram", label: "Программа обучения", placeholder: "Например, Software Engineering" },
                { name: "course", label: "Курс", placeholder: "Например, 2" },
              ] as const).map(({ name, label, placeholder }) => {
                const error = form.formState.errors[name];
                return (
                  <div className="space-y-1.5" key={name}>
                    <Label htmlFor={name}>{label} <span className="text-red-600">*</span></Label>
                    <Input
                      id={name}
                      placeholder={placeholder}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? `${name}-err` : undefined}
                      {...form.register(name)}
                    />
                    {error && <p id={`${name}-err`} className="text-xs text-red-600">{error.message}</p>}
                  </div>
                );
              })}
            </div>

            {universityType === "external" && (
              <div className="space-y-1.5">
                <Label htmlFor="universityName">
                  Название университета <span className="text-red-600">*</span>
                </Label>
                <Input
                  id="universityName"
                  placeholder="МФТИ, ИТМО, КФУ, ВШЭ..."
                  aria-invalid={Boolean(form.formState.errors.universityName)}
                  aria-describedby={
                    form.formState.errors.universityName ? "universityName-err" : undefined
                  }
                  {...form.register("universityName")}
                />
                {form.formState.errors.universityName && (
                  <p id="universityName-err" className="text-xs text-red-600">
                    {form.formState.errors.universityName.message}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="skills">
                Навыки и стек <span className="text-red-600">*</span>
              </Label>
              <Input
                id="skills"
                placeholder="Python, PyTorch, NLP, анализ данных, React..."
                aria-invalid={Boolean(form.formState.errors.skills)}
                aria-describedby={form.formState.errors.skills ? "skills-err" : undefined}
                {...form.register("skills")}
              />
              {form.formState.errors.skills && (
                <p id="skills-err" className="text-xs text-red-600">
                  {form.formState.errors.skills.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="motivation">
                Мотивация <span className="text-red-600">*</span>
              </Label>
              <Textarea
                id="motivation"
                rows={3}
                placeholder="Почему интересно это направление и какой результат планируете (публикация, ВКР, практика)."
                aria-invalid={Boolean(form.formState.errors.motivation)}
                aria-describedby={form.formState.errors.motivation ? "motivation-err" : undefined}
                {...form.register("motivation")}
              />
              {form.formState.errors.motivation && (
                <p id="motivation-err" className="text-xs text-red-600">
                  {form.formState.errors.motivation.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="links">Ссылки (GitHub, CV, Telegram)</Label>
              <Input
                id="links"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="https://github.com/username, @telegram"
                {...form.register("links")}
              />
            </div>

            <div className="pt-0.5">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={studentTrack === "already_researching"}
                  onChange={(e) =>
                    form.setValue(
                      "studentTrack",
                      e.target.checked ? "already_researching" : "newcomer",
                    )
                  }
                  className="h-4 w-4 rounded border-slate-300 accent-emerald-700"
                />
                Я уже веду собственное исследование
              </label>
            </div>

            {(studentTrack === "already_researching" || mode === "ongoing_research") && (
              <div className="space-y-1.5">
                <Label htmlFor="currentResearchInfo">Текущее исследование</Label>
                <Textarea
                  id="currentResearchInfo"
                  rows={2}
                  placeholder="Тема, текущий этап, какая поддержка или коллаборация интересует..."
                  aria-invalid={Boolean(form.formState.errors.currentResearchInfo)}
                  aria-describedby={
                    form.formState.errors.currentResearchInfo
                      ? "currentResearchInfo-err"
                      : undefined
                  }
                  {...form.register("currentResearchInfo")}
                />
                {form.formState.errors.currentResearchInfo && (
                  <p id="currentResearchInfo-err" className="text-xs text-red-600">
                    {form.formState.errors.currentResearchInfo.message}
                  </p>
                )}
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
              >
                {serverError}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                Отмена
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Отправка...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Отправить заявку
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
