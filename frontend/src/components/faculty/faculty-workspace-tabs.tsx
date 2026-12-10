"use client";

import { portalRequest } from "@/lib/api/portal-request";

import { FormEvent, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Plus, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  GraduateDegreeLevel,
  INNOPOLIS_PROGRAMS_BY_TYPE,
  PAPER_STATUS_LABELS,
  PaperSubmissionStatus,
} from "@/lib/types/portal";

type FormFeedback = { type: "success" | "error"; message: string } | null;

function StatusBanner({ feedback }: { feedback: FormFeedback }) {
  if (!feedback) return null;
  if (feedback.type === "success") {
    return (
      <div
        role="status"
        className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
      >
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
        <span>{feedback.message}</span>
      </div>
    );
  }
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
      <span>{feedback.message}</span>
    </div>
  );
}

// ============================================================================
// 1. Планируемые статьи
// ============================================================================

const EMPTY_PAPER = {
  submissionStatus: "planned" as PaperSubmissionStatus,
  submissionDate: "",
  publicationDate: "",
  authors: "",
  title: "",
  journal: "",
  authorTelegram: "",
  supervisorName: "",
  supervisorTelegram: "",
  paymentRequired: false,
  paymentAmount: "",
};

export function PapersForm() {
  const [form, setForm] = useState(EMPTY_PAPER);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await portalRequest("/api/faculty/papers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        const msg = data?.error ?? "Не удалось отправить форму.";
        setFeedback({ type: "error", message: msg });
        toast.error(msg);
        return;
      }
      setForm(EMPTY_PAPER);
      setFeedback({ type: "success", message: "Данные о статье отправлены." });
      toast.success("Статья отправлена");
    } catch {
      setFeedback({ type: "error", message: "Ошибка сети при отправке." });
      toast.error("Ошибка сети");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="paper-status">Статус подачи</Label>
          <Select
            id="paper-status"
            value={form.submissionStatus}
            onChange={(e) =>
              setForm({ ...form, submissionStatus: e.target.value as PaperSubmissionStatus })
            }
          >
            {(Object.keys(PAPER_STATUS_LABELS) as PaperSubmissionStatus[]).map((k) => (
              <option key={k} value={k}>
                {PAPER_STATUS_LABELS[k]}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="paper-sub-date">Дата подачи</Label>
          <Input
            id="paper-sub-date"
            maxLength={60}
            value={form.submissionDate}
            onChange={(e) => setForm({ ...form, submissionDate: e.target.value })}
            placeholder="Например: Май 2026"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="paper-pub-date">Дата публикации (если известна или ориентировочно)</Label>
          <Input
            id="paper-pub-date"
            maxLength={60}
            value={form.publicationDate}
            onChange={(e) => setForm({ ...form, publicationDate: e.target.value })}
            placeholder="Например: Осень 2026"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="paper-authors">
            Автор (ы) <span className="text-red-500">*</span>
          </Label>
          <Input
            id="paper-authors"
            required
            minLength={2}
            maxLength={240}
            value={form.authors}
            onChange={(e) => setForm({ ...form, authors: e.target.value })}
            placeholder="Иванов И.И., Петрова А.С."
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="paper-title">
            Название статьи <span className="text-red-500">*</span>
          </Label>
          <Input
            id="paper-title"
            required
            minLength={3}
            maxLength={240}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Название статьи"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="paper-journal">Название журнала</Label>
          <Input
            id="paper-journal"
            maxLength={200}
            value={form.journal}
            onChange={(e) => setForm({ ...form, journal: e.target.value })}
            placeholder="Журнал / конференция"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="paper-author-tg">Автор, контакт ТГ</Label>
          <Input
            id="paper-author-tg"
            maxLength={100}
            value={form.authorTelegram}
            onChange={(e) => setForm({ ...form, authorTelegram: e.target.value })}
            placeholder="@username"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="paper-sup">Научный руководитель / Преподаватель</Label>
          <Input
            id="paper-sup"
            maxLength={160}
            value={form.supervisorName}
            onChange={(e) => setForm({ ...form, supervisorName: e.target.value })}
            placeholder="ФИО"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="paper-sup-tg">Научный руководитель / Преподаватель, контакт ТГ</Label>
          <Input
            id="paper-sup-tg"
            maxLength={100}
            value={form.supervisorTelegram}
            onChange={(e) => setForm({ ...form, supervisorTelegram: e.target.value })}
            placeholder="@supervisor"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <Switch
            id="paper-pay"
            checked={form.paymentRequired}
            onCheckedChange={(checked) =>
              setForm({ ...form, paymentRequired: checked, paymentAmount: checked ? form.paymentAmount : "" })
            }
          />
          <Label htmlFor="paper-pay" className="cursor-pointer text-xs text-slate-700">
            Требуется ли оплата
          </Label>
        </div>

        {form.paymentRequired && (
          <div className="min-w-[200px] flex-1">
            <Input
              aria-label="Если оплата требуется, сколько"
              maxLength={100}
              value={form.paymentAmount}
              onChange={(e) => setForm({ ...form, paymentAmount: e.target.value })}
              placeholder="Если оплата требуется, сколько"
            />
          </div>
        )}
      </div>

      <StatusBanner feedback={feedback} />

      <div className="flex justify-end">
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Отправка...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              Отправить
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

// ============================================================================
// 2. Магистранты и аспиранты (несколько человек, неполные поля)
// ============================================================================

interface GraduateRow {
  degreeLevel: GraduateDegreeLevel;
  studyProgram: string;
  fullName: string;
  contact: string;
  researchDirection: string;
  supervisorName: string;
  thesisTopic: string;
}

const EMPTY_GRADUATE: GraduateRow = {
  degreeLevel: "master",
  studyProgram: "",
  fullName: "",
  contact: "",
  researchDirection: "",
  supervisorName: "",
  thesisTopic: "",
};

export function GraduatesForm() {
  const [rows, setRows] = useState<GraduateRow[]>([{ ...EMPTY_GRADUATE }]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback>(null);

  const updateRow = (i: number, next: GraduateRow) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? next : r)));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nonEmpty = rows.filter((r) => r.fullName.trim() || r.thesisTopic.trim());
    if (nonEmpty.length === 0) {
      setFeedback({
        type: "error",
        message: "Укажите хотя бы ФИО или название темы для одного обучающегося.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await portalRequest("/api/faculty/graduates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: nonEmpty }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        const msg = data?.error ?? "Не удалось отправить форму.";
        setFeedback({ type: "error", message: msg });
        toast.error(msg);
        return;
      }
      setRows([{ ...EMPTY_GRADUATE }]);
      setFeedback({ type: "success", message: `Отправлено записей: ${nonEmpty.length}.` });
      toast.success("Данные отправлены");
    } catch {
      setFeedback({ type: "error", message: "Ошибка сети при отправке." });
      toast.error("Ошибка сети");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8"
    >
      <p className="text-xs text-slate-500">
        Можно добавить сразу нескольких человек и заполнить не все поля — достаточно указать ФИО
        или название темы.
      </p>

      <div className="space-y-4">
        {rows.map((row, idx) => {
          const programs = INNOPOLIS_PROGRAMS_BY_TYPE[row.degreeLevel];
          return (
            <div
              key={idx}
              className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  Обучающийся #{idx + 1}
                </span>
                {rows.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                    className="h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Убрать
                  </Button>
                )}
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor={`grad-${idx}-level`}>Ступень</Label>
                  <Select
                    id={`grad-${idx}-level`}
                    value={row.degreeLevel}
                    onChange={(e) =>
                      updateRow(idx, {
                        ...row,
                        degreeLevel: e.target.value as GraduateDegreeLevel,
                        studyProgram: "",
                      })
                    }
                  >
                    <option value="master">Магистратура</option>
                    <option value="phd">Аспирантура</option>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`grad-${idx}-prog`}>Программа</Label>
                  <Select
                    id={`grad-${idx}-prog`}
                    value={row.studyProgram}
                    onChange={(e) => updateRow(idx, { ...row, studyProgram: e.target.value })}
                  >
                    <option value="">Не указана</option>
                    {programs.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`grad-${idx}-name`}>ФИО</Label>
                  <Input
                    id={`grad-${idx}-name`}
                    maxLength={160}
                    value={row.fullName}
                    onChange={(e) => updateRow(idx, { ...row, fullName: e.target.value })}
                    placeholder="ФИО обучающегося"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`grad-${idx}-tg`}>Контакт ТГ</Label>
                  <Input
                    id={`grad-${idx}-tg`}
                    maxLength={160}
                    value={row.contact}
                    onChange={(e) => updateRow(idx, { ...row, contact: e.target.value })}
                    placeholder="@username"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`grad-${idx}-dir`}>Направление исследований</Label>
                  <Input
                    id={`grad-${idx}-dir`}
                    maxLength={160}
                    value={row.researchDirection}
                    onChange={(e) => updateRow(idx, { ...row, researchDirection: e.target.value })}
                    placeholder="ML, ИИ интеграция, Безопасность..."
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor={`grad-${idx}-sup`}>Научный руководитель</Label>
                  <Input
                    id={`grad-${idx}-sup`}
                    maxLength={160}
                    value={row.supervisorName}
                    onChange={(e) => updateRow(idx, { ...row, supervisorName: e.target.value })}
                    placeholder="ФИО руководителя"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor={`grad-${idx}-topic`}>Название (если уже сформировано)</Label>
                  <Input
                    id={`grad-${idx}-topic`}
                    maxLength={300}
                    value={row.thesisTopic}
                    onChange={(e) => updateRow(idx, { ...row, thesisTopic: e.target.value })}
                    placeholder="Тема ВКР / диссертации"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <StatusBanner feedback={feedback} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRows((prev) => [...prev, { ...EMPTY_GRADUATE }])}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Добавить ещё человека
        </Button>

        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Отправка...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              Отправить
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

// ============================================================================
// 3. Направления исследований преподавателей
// ============================================================================

const EMPTY_DIRECTION = {
  facultyName: "",
  facultyRole: "",
  directionName: "",
  keywords: "",
  description: "",
  contact: "",
};

export function DirectionsForm() {
  const [form, setForm] = useState(EMPTY_DIRECTION);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await portalRequest("/api/faculty/directions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        const msg = data?.error ?? "Не удалось отправить форму.";
        setFeedback({ type: "error", message: msg });
        toast.error(msg);
        return;
      }
      setForm(EMPTY_DIRECTION);
      setFeedback({ type: "success", message: "Направление исследований отправлено." });
      toast.success("Направление отправлено");
    } catch {
      setFeedback({ type: "error", message: "Ошибка сети при отправке." });
      toast.error("Ошибка сети");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="dir-faculty">
            ФИО преподавателя <span className="text-red-500">*</span>
          </Label>
          <Input
            id="dir-faculty"
            required
            minLength={2}
            maxLength={160}
            value={form.facultyName}
            onChange={(e) => setForm({ ...form, facultyName: e.target.value })}
            placeholder="Иванов Иван Иванович"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dir-contact">Контакт (ТГ / email)</Label>
          <Input
            id="dir-contact"
            maxLength={160}
            value={form.contact}
            onChange={(e) => setForm({ ...form, contact: e.target.value })}
            placeholder="@username"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="dir-name">
            Направление исследований <span className="text-red-500">*</span>
          </Label>
          <Input
            id="dir-name"
            required
            minLength={2}
            maxLength={200}
            value={form.directionName}
            onChange={(e) => setForm({ ...form, directionName: e.target.value })}
            placeholder="Название научного направления"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dir-role">Должность / лаборатория</Label>
          <Input
            id="dir-role"
            maxLength={160}
            value={form.facultyRole}
            onChange={(e) => setForm({ ...form, facultyRole: e.target.value })}
            placeholder="Доцент, научный сотрудник..."
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dir-keywords">Ключевые слова</Label>
          <Input
            id="dir-keywords"
            maxLength={300}
            value={form.keywords}
            onChange={(e) => setForm({ ...form, keywords: e.target.value })}
            placeholder="LLM, RAG, evaluation..."
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="dir-desc">Краткое описание</Label>
          <Textarea
            id="dir-desc"
            rows={3}
            maxLength={2500}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Опишите тематику и ключевые задачи направления"
          />
        </div>
      </div>

      <StatusBanner feedback={feedback} />

      <div className="flex justify-end">
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Отправка...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              Отправить
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

// ============================================================================
// 4. Задачи для студентов (попадают в студенческий раздел «Делать»)
// ============================================================================

const EMPTY_TASK = {
  title: "",
  description: "",
  expectedResult: "",
  additionalInfo: "",
  supervisorName: "",
  contour: "Обучение",
  status: "free" as "free" | "taken",
};

export function FacultyTaskForm() {
  const [form, setForm] = useState(EMPTY_TASK);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await portalRequest("/api/faculty/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        const msg = data?.error ?? "Не удалось отправить задачу.";
        setFeedback({ type: "error", message: msg });
        toast.error(msg);
        return;
      }
      setForm(EMPTY_TASK);
      setFeedback({
        type: "success",
        message: form.status === "taken"
          ? "Задача сохранена со статусом «Взяли в разработку»."
          : "Задача отправлена и появилась в открытом бэклоге студентов («Делать»).",
      });
      toast.success("Задача отправлена");
    } catch {
      setFeedback({ type: "error", message: "Ошибка сети при отправке." });
      toast.error("Ошибка сети");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="task-title">
            Название задачи <span className="text-red-500">*</span>
          </Label>
          <Input
            id="task-title"
            required
            minLength={3}
            maxLength={200}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Краткое название задачи"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-sup">ФИО преподавателя</Label>
          <Input
            id="task-sup"
            maxLength={160}
            value={form.supervisorName}
            onChange={(e) => setForm({ ...form, supervisorName: e.target.value })}
            placeholder="Иванов Иван Иванович"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="task-contour">Тип / контур</Label>
          <Select
            id="task-contour"
            value={form.contour}
            onChange={(e) => setForm({ ...form, contour: e.target.value })}
          >
            <option value="Обучение">Обучение</option>
            <option value="Оргконтур">Оргконтур</option>
            <option value="Наука">Наука</option>
          </Select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="task-desc">
            Описание <span className="text-red-500">*</span>
          </Label>
          <Textarea
            id="task-desc"
            required
            minLength={10}
            maxLength={3000}
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Что нужно сделать студенту"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="task-result">
            Ожидаемый результат <span className="text-red-500">*</span>
          </Label>
          <Textarea
            id="task-result"
            required
            minLength={5}
            maxLength={1500}
            rows={2}
            value={form.expectedResult}
            onChange={(e) => setForm({ ...form, expectedResult: e.target.value })}
            placeholder="Прототип, репозиторий, отчёт..."
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="task-extra">Дополнительная информация</Label>
          <Textarea
            id="task-extra"
            maxLength={2000}
            rows={2}
            value={form.additionalInfo}
            onChange={(e) => setForm({ ...form, additionalInfo: e.target.value })}
            placeholder="Стек, ссылки, формат взаимодействия"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Switch
          id="task-taken"
          checked={form.status === "taken"}
          onCheckedChange={(checked) => setForm({ ...form, status: checked ? "taken" : "free" })}
        />
        <Label htmlFor="task-taken">Взяли в разработку</Label>
      </div>

      <StatusBanner feedback={feedback} />

      <div className="flex justify-end">
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Отправка...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              Отправить
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
