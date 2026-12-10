"use client";

import { FormEvent, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Compass,
  FileText,
  GraduationCap,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  FacultyDirection,
  FacultyTask,
  GRADUATE_DEGREE_LABELS,
  GraduateDegreeLevel,
  GraduateStudent,
  INNOPOLIS_PROGRAMS_BY_TYPE,
  PAPER_STATUS_LABELS,
  PROGRAM_TYPE_LABELS,
  PaperSubmissionStatus,
  PlannedPaper,
  StudentProgramType,
} from "@/lib/types/portal";
import { formatRuDate } from "@/lib/utils";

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

interface PaperFormState {
  title: string;
  authors: string;
  submissionStatus: PaperSubmissionStatus;
  journal: string;
  submissionDate: string;
  publicationDate: string;
  authorTelegram: string;
  supervisorName: string;
  supervisorTelegram: string;
  paymentRequired: boolean;
  paymentAmount: string;
  notes: string;
}

const EMPTY_PAPER_FORM: PaperFormState = {
  title: "",
  authors: "",
  submissionStatus: "planned",
  journal: "",
  submissionDate: "",
  publicationDate: "",
  authorTelegram: "",
  supervisorName: "",
  supervisorTelegram: "",
  paymentRequired: false,
  paymentAmount: "",
  notes: "",
};

function paperToForm(p: PlannedPaper): PaperFormState {
  return {
    title: p.title,
    authors: p.authors,
    submissionStatus: p.submissionStatus,
    journal: p.journal,
    submissionDate: p.submissionDate,
    publicationDate: p.publicationDate,
    authorTelegram: p.authorTelegram,
    supervisorName: p.supervisorName,
    supervisorTelegram: p.supervisorTelegram,
    paymentRequired: p.paymentRequired,
    paymentAmount: p.paymentAmount,
    notes: p.notes,
  };
}

function PaperFormFields({
  idPrefix,
  form,
  onChange,
}: {
  idPrefix: string;
  form: PaperFormState;
  onChange: (next: PaperFormState) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={`${idPrefix}-title`}>
            Название статьи <span className="text-red-500">*</span>
          </Label>
          <Input
            id={`${idPrefix}-title`}
            required
            minLength={3}
            maxLength={240}
            value={form.title}
            onChange={(e) => onChange({ ...form, title: e.target.value })}
            placeholder="Например: LLM-агенты для персонализированного устного экзамена"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-authors`}>
            Авторы <span className="text-red-500">*</span>
          </Label>
          <Input
            id={`${idPrefix}-authors`}
            required
            minLength={2}
            maxLength={240}
            value={form.authors}
            onChange={(e) => onChange({ ...form, authors: e.target.value })}
            placeholder="Иванов И.И., Петрова А.С."
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-status`}>Статус подачи</Label>
          <Select
            id={`${idPrefix}-status`}
            value={form.submissionStatus}
            onChange={(e) =>
              onChange({ ...form, submissionStatus: e.target.value as PaperSubmissionStatus })
            }
          >
            {(Object.keys(PAPER_STATUS_LABELS) as PaperSubmissionStatus[]).map((key) => (
              <option key={key} value={key}>
                {PAPER_STATUS_LABELS[key]}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-journal`}>Журнал / конференция</Label>
          <Input
            id={`${idPrefix}-journal`}
            maxLength={200}
            value={form.journal}
            onChange={(e) => onChange({ ...form, journal: e.target.value })}
            placeholder="AIED 2026, EDM, ACL, ВАК / Scopus..."
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-sub-date`}>Плановая дата подачи</Label>
          <Input
            id={`${idPrefix}-sub-date`}
            maxLength={60}
            value={form.submissionDate}
            onChange={(e) => onChange({ ...form, submissionDate: e.target.value })}
            placeholder="Например: Май 2026 или 2026-05-15"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-pub-date`}>Ожидаемая дата публикации</Label>
          <Input
            id={`${idPrefix}-pub-date`}
            maxLength={60}
            value={form.publicationDate}
            onChange={(e) => onChange({ ...form, publicationDate: e.target.value })}
            placeholder="Например: Осень 2026"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-author-tg`}>Telegram контактного автора</Label>
          <Input
            id={`${idPrefix}-author-tg`}
            maxLength={100}
            value={form.authorTelegram}
            onChange={(e) => onChange({ ...form, authorTelegram: e.target.value })}
            placeholder="@username"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-sup-name`}>Научный руководитель</Label>
          <Input
            id={`${idPrefix}-sup-name`}
            maxLength={160}
            value={form.supervisorName}
            onChange={(e) => onChange({ ...form, supervisorName: e.target.value })}
            placeholder="ФИО руководителя"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-sup-tg`}>Telegram руководителя</Label>
          <Input
            id={`${idPrefix}-sup-tg`}
            maxLength={100}
            value={form.supervisorTelegram}
            onChange={(e) => onChange({ ...form, supervisorTelegram: e.target.value })}
            placeholder="@supervisor"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <Switch
            id={`${idPrefix}-pay`}
            checked={form.paymentRequired}
            onCheckedChange={(checked) =>
              onChange({
                ...form,
                paymentRequired: checked,
                paymentAmount: checked ? form.paymentAmount : "",
              })
            }
          />
          <Label htmlFor={`${idPrefix}-pay`} className="cursor-pointer text-xs text-slate-700">
            Требуется оплата публикации / оргвзноса
          </Label>
        </div>

        {form.paymentRequired && (
          <div className="min-w-[200px] flex-1">
            <Input
              aria-label="Сумма оплаты"
              maxLength={100}
              value={form.paymentAmount}
              onChange={(e) => onChange({ ...form, paymentAmount: e.target.value })}
              placeholder="Ориентировочная сумма / валюта"
            />
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-notes`}>Комментарий / заметки</Label>
        <Textarea
          id={`${idPrefix}-notes`}
          rows={2}
          maxLength={2000}
          value={form.notes}
          onChange={(e) => onChange({ ...form, notes: e.target.value })}
          placeholder="Дедлайны, требования к экспериментам, соавторы..."
        />
      </div>
    </div>
  );
}

export function PapersSection({
  items,
  onChange,
}: {
  items: PlannedPaper[];
  onChange: (next: PlannedPaper[]) => void;
}) {
  const [form, setForm] = useState<PaperFormState>(EMPTY_PAPER_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback>(null);

  const [editing, setEditing] = useState<PlannedPaper | null>(null);
  const [editForm, setEditForm] = useState<PaperFormState>(EMPTY_PAPER_FORM);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingEdit, setDeletingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/faculty/papers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => null)) as {
        item?: PlannedPaper;
        error?: string;
      } | null;
      if (!res.ok || !data?.item) {
        const msg = data?.error ?? "Не удалось сохранить статью.";
        setFeedback({ type: "error", message: msg });
        toast.error(msg);
        return;
      }
      onChange([data.item, ...items]);
      setForm(EMPTY_PAPER_FORM);
      setFeedback({ type: "success", message: `Статья «${data.item.title}» добавлена.` });
      toast.success("Статья сохранена");
    } catch {
      setFeedback({ type: "error", message: "Ошибка сети при сохранении статьи." });
      toast.error("Ошибка сети");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/faculty/papers/${encodeURIComponent(editing.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const data = (await res.json().catch(() => null)) as {
        item?: PlannedPaper;
        error?: string;
      } | null;
      if (!res.ok || !data?.item) {
        setEditError(data?.error ?? "Не удалось обновить статью.");
        return;
      }
      onChange(items.map((p) => (p.id === data.item!.id ? data.item! : p)));
      setEditing(null);
      toast.success("Изменения статьи сохранены");
    } catch {
      setEditError("Ошибка сети при обновлении статьи.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEdit = async () => {
    if (!editing) return;
    setDeletingEdit(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/faculty/papers/${encodeURIComponent(editing.id)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setEditError(data?.error ?? "Не удалось удалить статью.");
        return;
      }
      onChange(items.filter((p) => p.id !== editing.id));
      setEditing(null);
      setConfirmDelete(false);
      toast.success("Статья удалена");
    } catch {
      setEditError("Ошибка сети при удалении статьи.");
    } finally {
      setDeletingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Добавить планируемую или подаваемую статью
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Внутренний реестр публикаций лаборатории. Эта информация не отображается студентам.
          </p>
        </div>

        <PaperFormFields idPrefix="new-paper" form={form} onChange={setForm} />

        <StatusBanner feedback={feedback} />

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Сохранение...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Добавить статью
              </>
            )}
          </Button>
        </div>
      </form>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Добавленные статьи <span className="font-mono text-slate-400">({items.length})</span>
          </h3>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
            Планируемых статей пока нет. Добавьте первую запись через форму выше.
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {items.map((paper) => (
              <div
                key={paper.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start sm:px-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="emerald">{PAPER_STATUS_LABELS[paper.submissionStatus]}</Badge>
                    {paper.journal && <Badge variant="outline">{paper.journal}</Badge>}
                    {paper.paymentRequired && (
                      <Badge variant="amber">
                        Оплата{paper.paymentAmount ? `: ${paper.paymentAmount}` : ""}
                      </Badge>
                    )}
                    <span className="font-mono text-xs text-slate-400">{paper.id}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{paper.title}</p>
                  <p className="text-xs text-slate-600">
                    Авторы: {paper.authors}
                    {paper.supervisorName ? ` · Рук.: ${paper.supervisorName}` : ""}
                  </p>
                  <p className="text-xs text-slate-500">
                    {paper.submissionDate ? `Подача: ${paper.submissionDate}` : "Дата подачи не указана"}
                    {paper.publicationDate ? ` · Публикация: ${paper.publicationDate}` : ""}
                    {" · "}Обновлено {formatRuDate(paper.updatedAt)}
                  </p>
                  {paper.notes && (
                    <p className="text-xs text-slate-600 whitespace-pre-line">{paper.notes}</p>
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    setEditing(paper);
                    setEditForm(paperToForm(paper));
                    setEditError(null);
                    setConfirmDelete(false);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Редактировать
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            setConfirmDelete(false);
          }
        }}
      >
        {editing && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Редактировать статью</DialogTitle>
              <DialogDescription className="font-mono text-xs">{editing.id}</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveEdit} className="mt-2 space-y-4">
              <PaperFormFields idPrefix="edit-paper" form={editForm} onChange={setEditForm} />
              {editError && <StatusBanner feedback={{ type: "error", message: editError }} />}
              <DialogFooter className="flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 sm:justify-between">
                <div>
                  {confirmDelete ? (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-red-300 bg-red-600 text-white hover:bg-red-700 hover:text-white"
                        disabled={deletingEdit || savingEdit}
                        onClick={handleDeleteEdit}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {deletingEdit ? "Удаление..." : "Подтвердить удаление"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={deletingEdit}
                        onClick={() => setConfirmDelete(false)}
                      >
                        Отмена
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      disabled={savingEdit}
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Удалить статью
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingEdit || deletingEdit}
                    onClick={() => {
                      setEditing(null);
                      setConfirmDelete(false);
                    }}
                  >
                    Отмена
                  </Button>
                  <Button type="submit" disabled={savingEdit || deletingEdit}>
                    {savingEdit ? "Сохранение..." : "Сохранить изменения"}
                  </Button>
                </div>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

// ============================================================================
// 2. Магистранты и аспиранты (мультидобавление + неполные поля)
// ============================================================================

interface GraduateFormRow {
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
}

const EMPTY_GRADUATE_ROW: GraduateFormRow = {
  fullName: "",
  degreeLevel: "master",
  studyProgram: "",
  thesisTopic: "",
  supervisorName: "",
  researchDirection: "",
  specialtyCode: "",
  expectedDefense: "",
  contact: "",
  notes: "",
};

function graduateToRow(g: GraduateStudent): GraduateFormRow {
  return {
    fullName: g.fullName,
    degreeLevel: g.degreeLevel,
    studyProgram: g.studyProgram ?? "",
    thesisTopic: g.thesisTopic,
    supervisorName: g.supervisorName,
    researchDirection: g.researchDirection,
    specialtyCode: g.specialtyCode,
    expectedDefense: g.expectedDefense,
    contact: g.contact,
    notes: g.notes,
  };
}

function GraduateRowFields({
  idPrefix,
  row,
  onChange,
}: {
  idPrefix: string;
  row: GraduateFormRow;
  onChange: (next: GraduateFormRow) => void;
}) {
  const programs = INNOPOLIS_PROGRAMS_BY_TYPE[row.degreeLevel];
  return (
    <div className="grid gap-3.5 sm:grid-cols-2">
      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-level`}>Ступень программы</Label>
        <Select
          id={`${idPrefix}-level`}
          value={row.degreeLevel}
          onChange={(e) =>
            onChange({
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
        <Label htmlFor={`${idPrefix}-prog`}>Программа</Label>
        <Select
          id={`${idPrefix}-prog`}
          value={row.studyProgram}
          onChange={(e) => onChange({ ...row, studyProgram: e.target.value })}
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
        <Label htmlFor={`${idPrefix}-name`}>ФИО</Label>
        <Input
          id={`${idPrefix}-name`}
          maxLength={160}
          value={row.fullName}
          onChange={(e) => onChange({ ...row, fullName: e.target.value })}
          placeholder="Можно оставить пустым, если указана тема"
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-contact`}>Контакт ТГ</Label>
        <Input
          id={`${idPrefix}-contact`}
          maxLength={160}
          value={row.contact}
          onChange={(e) => onChange({ ...row, contact: e.target.value })}
          placeholder="@username"
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-dir`}>Направление исследований</Label>
        <Input
          id={`${idPrefix}-dir`}
          maxLength={160}
          value={row.researchDirection}
          onChange={(e) => onChange({ ...row, researchDirection: e.target.value })}
          placeholder="Например: ML, ИИ интеграция, Безопасность"
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-sup`}>Научный руководитель</Label>
        <Input
          id={`${idPrefix}-sup`}
          maxLength={160}
          value={row.supervisorName}
          onChange={(e) => onChange({ ...row, supervisorName: e.target.value })}
          placeholder="ФИО преподавателя"
        />
      </div>

      <div className="space-y-1 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-topic`}>Название (если уже сформировано)</Label>
        <Input
          id={`${idPrefix}-topic`}
          maxLength={300}
          value={row.thesisTopic}
          onChange={(e) => onChange({ ...row, thesisTopic: e.target.value })}
          placeholder="Тема ВКР / диссертации (можно оставить пустым, если указано ФИО)"
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-code`}>Код специальности</Label>
        <Input
          id={`${idPrefix}-code`}
          maxLength={60}
          value={row.specialtyCode}
          onChange={(e) => onChange({ ...row, specialtyCode: e.target.value })}
          placeholder="Например: 2.3.5"
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor={`${idPrefix}-defense`}>Ожидаемая защита / заметка</Label>
        <Input
          id={`${idPrefix}-defense`}
          maxLength={80}
          value={row.expectedDefense}
          onChange={(e) => onChange({ ...row, expectedDefense: e.target.value })}
          placeholder="Например: Июнь 2027"
        />
      </div>
    </div>
  );
}

export function GraduatesSection({
  items,
  onChange,
}: {
  items: GraduateStudent[];
  onChange: (next: GraduateStudent[]) => void;
}) {
  const [rows, setRows] = useState<GraduateFormRow[]>([{ ...EMPTY_GRADUATE_ROW }]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback>(null);

  const [editing, setEditing] = useState<GraduateStudent | null>(null);
  const [editRow, setEditRow] = useState<GraduateFormRow>(EMPTY_GRADUATE_ROW);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const updateRow = (index: number, next: GraduateFormRow) => {
    setRows((prev) => prev.map((r, i) => (i === index ? next : r)));
  };

  const addRow = () => {
    setRows((prev) => [...prev, { ...EMPTY_GRADUATE_ROW }]);
  };

  const removeRow = (index: number) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const nonEmpty = rows.filter((r) => r.fullName.trim() || r.thesisTopic.trim());
    if (nonEmpty.length === 0) {
      setFeedback({
        type: "error",
        message: "Заполните хотя бы ФИО обучающегося или тему ВКР/диссертации.",
      });
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/faculty/graduates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: nonEmpty }),
      });
      const data = (await res.json().catch(() => null)) as {
        items?: GraduateStudent[];
        error?: string;
      } | null;
      if (!res.ok || !data?.items) {
        const msg = data?.error ?? "Не удалось сохранить обучающихся.";
        setFeedback({ type: "error", message: msg });
        toast.error(msg);
        return;
      }
      onChange([...data.items, ...items]);
      setRows([{ ...EMPTY_GRADUATE_ROW }]);
      setFeedback({
        type: "success",
        message: `Добавлено записей: ${data.items.length}.`,
      });
      toast.success(`Сохранено обучающихся: ${data.items.length}`);
    } catch {
      setFeedback({ type: "error", message: "Ошибка сети при сохранении обучающихся." });
      toast.error("Ошибка сети");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/faculty/graduates/${encodeURIComponent(editing.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editRow),
      });
      const data = (await res.json().catch(() => null)) as {
        item?: GraduateStudent;
        error?: string;
      } | null;
      if (!res.ok || !data?.item) {
        setEditError(data?.error ?? "Не удалось обновить запись.");
        return;
      }
      onChange(items.map((g) => (g.id === data.item!.id ? data.item! : g)));
      setEditing(null);
      toast.success("Запись обучающегося обновлена");
    } catch {
      setEditError("Ошибка сети при обновлении записи.");
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Добавить магистрантов и аспирантов
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Можно добавить сразу нескольких человек и заполнить не все поля — достаточно указать
              ФИО или тему ВКР/диссертации.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addRow}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Добавить ещё человека
          </Button>
        </div>

        <div className="space-y-4">
          {rows.map((row, idx) => (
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
                    onClick={() => removeRow(idx)}
                    className="h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Убрать
                  </Button>
                )}
              </div>
              <GraduateRowFields
                idPrefix={`grad-${idx}`}
                row={row}
                onChange={(next) => updateRow(idx, next)}
              />
            </div>
          ))}
        </div>

        <StatusBanner feedback={feedback} />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="button" variant="outline" size="sm" onClick={addRow}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Ещё один обучающийся
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Сохранение...
              </>
            ) : (
              <>Сохранить ({rows.length})</>
            )}
          </Button>
        </div>
      </form>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Список магистрантов и аспирантов{" "}
          <span className="font-mono text-slate-400">({items.length})</span>
        </h3>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
            Записей о магистрантах и аспирантах пока нет.
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {items.map((grad) => (
              <div
                key={grad.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start sm:px-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={grad.degreeLevel === "phd" ? "blue" : "emerald"}>
                      {GRADUATE_DEGREE_LABELS[grad.degreeLevel]}
                    </Badge>
                    {grad.studyProgram && <Badge variant="outline">{grad.studyProgram}</Badge>}
                    {grad.specialtyCode && <Badge variant="outline">{grad.specialtyCode}</Badge>}
                    {grad.researchDirection && (
                      <Badge variant="outline">{grad.researchDirection}</Badge>
                    )}
                    <span className="font-mono text-xs text-slate-400">{grad.id}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">
                    {grad.fullName || "ФИО не указано"}
                  </p>
                  <p className="text-xs text-slate-700">
                    Тема: {grad.thesisTopic || "Тема пока не указана"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {grad.supervisorName ? `Рук.: ${grad.supervisorName} · ` : ""}
                    {grad.expectedDefense ? `Защита: ${grad.expectedDefense} · ` : ""}
                    {grad.contact ? `${grad.contact} · ` : ""}
                    Обновлено {formatRuDate(grad.updatedAt)}
                  </p>
                  {grad.notes && <p className="text-xs text-slate-600">{grad.notes}</p>}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    setEditing(grad);
                    setEditRow(graduateToRow(grad));
                    setEditError(null);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Редактировать
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        {editing && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Редактировать запись обучающегося</DialogTitle>
              <DialogDescription className="font-mono text-xs">{editing.id}</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveEdit} className="mt-2 space-y-4">
              <GraduateRowFields idPrefix="edit-grad" row={editRow} onChange={setEditRow} />
              {editError && <StatusBanner feedback={{ type: "error", message: editError }} />}
              <DialogFooter className="border-t border-slate-100 pt-4">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Отмена
                </Button>
                <Button type="submit" disabled={savingEdit}>
                  {savingEdit ? "Сохранение..." : "Сохранить изменения"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

// ============================================================================
// 3. Направления исследований преподавателей
// ============================================================================

interface DirectionFormState {
  facultyName: string;
  facultyRole: string;
  directionName: string;
  keywords: string;
  description: string;
  relatedProjects: string;
  contact: string;
}

const EMPTY_DIRECTION_FORM: DirectionFormState = {
  facultyName: "",
  facultyRole: "",
  directionName: "",
  keywords: "",
  description: "",
  relatedProjects: "",
  contact: "",
};

function directionToForm(d: FacultyDirection): DirectionFormState {
  return {
    facultyName: d.facultyName,
    facultyRole: d.facultyRole,
    directionName: d.directionName,
    keywords: d.keywords,
    description: d.description,
    relatedProjects: d.relatedProjects,
    contact: d.contact,
  };
}

function DirectionFormFields({
  idPrefix,
  form,
  onChange,
}: {
  idPrefix: string;
  form: DirectionFormState;
  onChange: (next: DirectionFormState) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-faculty`}>
          ФИО преподавателя <span className="text-red-500">*</span>
        </Label>
        <Input
          id={`${idPrefix}-faculty`}
          required
          minLength={2}
          maxLength={160}
          value={form.facultyName}
          onChange={(e) => onChange({ ...form, facultyName: e.target.value })}
          placeholder="Иванов Иван Иванович"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-role`}>Должность / лаборатория</Label>
        <Input
          id={`${idPrefix}-role`}
          maxLength={160}
          value={form.facultyRole}
          onChange={(e) => onChange({ ...form, facultyRole: e.target.value })}
          placeholder="Доцент, руководитель направления..."
        />
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-dir`}>
          Научное направление <span className="text-red-500">*</span>
        </Label>
        <Input
          id={`${idPrefix}-dir`}
          required
          minLength={2}
          maxLength={200}
          value={form.directionName}
          onChange={(e) => onChange({ ...form, directionName: e.target.value })}
          placeholder="Например: Агентные системы в образовании и автоматическая оценка знаний"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-keywords`}>Ключевые слова / методы</Label>
        <Input
          id={`${idPrefix}-keywords`}
          maxLength={300}
          value={form.keywords}
          onChange={(e) => onChange({ ...form, keywords: e.target.value })}
          placeholder="LLM, RAG, knowledge graphs, evaluation"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-contact`}>Контакт (email / Telegram)</Label>
        <Input
          id={`${idPrefix}-contact`}
          maxLength={160}
          value={form.contact}
          onChange={(e) => onChange({ ...form, contact: e.target.value })}
          placeholder="@username или i.ivanov@innopolis.ru"
        />
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-projects`}>Связанные проекты / гранты</Label>
        <Input
          id={`${idPrefix}-projects`}
          maxLength={300}
          value={form.relatedProjects}
          onChange={(e) => onChange({ ...form, relatedProjects: e.target.value })}
          placeholder="AI Tutor, генератор задач, курс по ИИ..."
        />
      </div>

      <div className="space-y-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-desc`}>Описание направления</Label>
        <Textarea
          id={`${idPrefix}-desc`}
          rows={3}
          maxLength={2500}
          value={form.description}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
          placeholder="Какие научные задачи решаются, какие результаты ожидаются, какие компетенции интересны..."
        />
      </div>
    </div>
  );
}

export function DirectionsSection({
  items,
  onChange,
}: {
  items: FacultyDirection[];
  onChange: (next: FacultyDirection[]) => void;
}) {
  const [form, setForm] = useState<DirectionFormState>(EMPTY_DIRECTION_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback>(null);

  const [editing, setEditing] = useState<FacultyDirection | null>(null);
  const [editForm, setEditForm] = useState<DirectionFormState>(EMPTY_DIRECTION_FORM);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/faculty/directions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => null)) as {
        item?: FacultyDirection;
        error?: string;
      } | null;
      if (!res.ok || !data?.item) {
        const msg = data?.error ?? "Не удалось сохранить направление.";
        setFeedback({ type: "error", message: msg });
        toast.error(msg);
        return;
      }
      onChange([data.item, ...items]);
      setForm(EMPTY_DIRECTION_FORM);
      setFeedback({
        type: "success",
        message: `Направление «${data.item.directionName}» сохранено.`,
      });
      toast.success("Научное направление сохранено");
    } catch {
      setFeedback({ type: "error", message: "Ошибка сети при сохранении направления." });
      toast.error("Ошибка сети");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/faculty/directions/${encodeURIComponent(editing.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const data = (await res.json().catch(() => null)) as {
        item?: FacultyDirection;
        error?: string;
      } | null;
      if (!res.ok || !data?.item) {
        setEditError(data?.error ?? "Не удалось обновить направление.");
        return;
      }
      onChange(items.map((d) => (d.id === data.item!.id ? data.item! : d)));
      setEditing(null);
      toast.success("Направление обновлено");
    } catch {
      setEditError("Ошибка сети при обновлении направления.");
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Добавить научное направление преподавателя
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Сбор информации о научных интересах и направлениях преподавателей лаборатории.
          </p>
        </div>

        <DirectionFormFields idPrefix="new-dir" form={form} onChange={setForm} />

        <StatusBanner feedback={feedback} />

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Сохранение...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Добавить направление
              </>
            )}
          </Button>
        </div>
      </form>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Научные направления <span className="font-mono text-slate-400">({items.length})</span>
        </h3>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
            Направления исследований пока не добавлены.
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {items.map((dir) => (
              <div
                key={dir.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start sm:px-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-900">{dir.directionName}</span>
                    <span className="font-mono text-xs text-slate-400">{dir.id}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {dir.facultyName}
                    {dir.facultyRole ? ` · ${dir.facultyRole}` : ""}
                    {dir.contact ? ` · ${dir.contact}` : ""}
                  </p>
                  {dir.description && (
                    <p className="text-xs text-slate-700 whitespace-pre-line">{dir.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {dir.keywords && <span>Ключевые слова: {dir.keywords}</span>}
                    {dir.relatedProjects && <span>· Проекты: {dir.relatedProjects}</span>}
                    <span>· Обновлено {formatRuDate(dir.updatedAt)}</span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    setEditing(dir);
                    setEditForm(directionToForm(dir));
                    setEditError(null);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Редактировать
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        {editing && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Редактировать направление</DialogTitle>
              <DialogDescription className="font-mono text-xs">{editing.id}</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveEdit} className="mt-2 space-y-4">
              <DirectionFormFields idPrefix="edit-dir" form={editForm} onChange={setEditForm} />
              {editError && <StatusBanner feedback={{ type: "error", message: editError }} />}
              <DialogFooter className="border-t border-slate-100 pt-4">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                  Отмена
                </Button>
                <Button type="submit" disabled={savingEdit}>
                  {savingEdit ? "Сохранение..." : "Сохранить изменения"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

// ============================================================================
// 4. Задачи для студентов (автоматически появляются в студенческом разделе «Делать»)
// ============================================================================

interface TaskFormState {
  title: string;
  description: string;
  expectedResult: string;
  additionalInfo: string;
  supervisorName: string;
  contour: string;
  complexity: string;
  timeline: string;
  targetAudience: string;
}

const EMPTY_TASK_FORM: TaskFormState = {
  title: "",
  description: "",
  expectedResult: "",
  additionalInfo: "",
  supervisorName: "",
  contour: "Обучение",
  complexity: "",
  timeline: "",
  targetAudience: "",
};

function taskToForm(t: FacultyTask): TaskFormState {
  return {
    title: t.title,
    description: t.description,
    expectedResult: t.expectedResult,
    additionalInfo: t.additionalInfo,
    supervisorName: t.supervisorName,
    contour: t.contour || "Обучение",
    complexity: t.complexity,
    timeline: t.timeline,
    targetAudience: t.targetAudience,
  };
}

function TaskFormFields({
  idPrefix,
  form,
  onChange,
}: {
  idPrefix: string;
  form: TaskFormState;
  onChange: (next: TaskFormState) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-title`}>
          Название задачи <span className="text-red-500">*</span>
        </Label>
        <Input
          id={`${idPrefix}-title`}
          required
          minLength={3}
          maxLength={200}
          value={form.title}
          onChange={(e) => onChange({ ...form, title: e.target.value })}
          placeholder="Например: Разработать бенчмарк для оценки качества подсказок AI-тьютора"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-desc`}>
          Описание задачи <span className="text-red-500">*</span>
        </Label>
        <Textarea
          id={`${idPrefix}-desc`}
          required
          minLength={10}
          maxLength={3000}
          rows={3}
          value={form.description}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
          placeholder="Подробно опишите контекст, проблему и шаги, которые предстоит выполнить студенту."
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-result`}>
          Ожидаемый результат <span className="text-red-500">*</span>
        </Label>
        <Textarea
          id={`${idPrefix}-result`}
          required
          minLength={5}
          maxLength={1500}
          rows={2}
          value={form.expectedResult}
          onChange={(e) => onChange({ ...form, expectedResult: e.target.value })}
          placeholder="Работающий прототип, репозиторий, отчёт с метриками, демо..."
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-extra`}>Дополнительная информация</Label>
        <Textarea
          id={`${idPrefix}-extra`}
          maxLength={2000}
          rows={2}
          value={form.additionalInfo}
          onChange={(e) => onChange({ ...form, additionalInfo: e.target.value })}
          placeholder="Требования к стеку, ссылки на материалы, формат взаимодействия..."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-sup`}>Куратор / преподаватель</Label>
          <Input
            id={`${idPrefix}-sup`}
            maxLength={160}
            value={form.supervisorName}
            onChange={(e) => onChange({ ...form, supervisorName: e.target.value })}
            placeholder="ФИО"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-contour`}>Контур</Label>
          <Select
            id={`${idPrefix}-contour`}
            value={form.contour}
            onChange={(e) => onChange({ ...form, contour: e.target.value })}
          >
            <option value="Обучение">Обучение</option>
            <option value="Оргконтур">Оргконтур</option>
            <option value="Наука">Наука</option>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-complexity`}>Сложность</Label>
          <Select
            id={`${idPrefix}-complexity`}
            value={form.complexity}
            onChange={(e) => onChange({ ...form, complexity: e.target.value })}
          >
            <option value="">Не указана</option>
            <option value="1">1 — Базовая</option>
            <option value="2">2 — Средняя</option>
            <option value="3">3 — Повышенная</option>
            <option value="4">4 — Сложная</option>
            <option value="5">5 — Исследовательская</option>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-timeline`}>Сроки</Label>
          <Input
            id={`${idPrefix}-timeline`}
            maxLength={120}
            value={form.timeline}
            onChange={(e) => onChange({ ...form, timeline: e.target.value })}
            placeholder="Например: 1 семестр"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={`${idPrefix}-ta`}>Целевая аудитория</Label>
          <Input
            id={`${idPrefix}-ta`}
            maxLength={160}
            value={form.targetAudience}
            onChange={(e) => onChange({ ...form, targetAudience: e.target.value })}
            placeholder="Студенты, преподаватели, администрация..."
          />
        </div>
      </div>
    </div>
  );
}

export function FacultyTasksSection({
  items,
  onChange,
}: {
  items: FacultyTask[];
  onChange: (next: FacultyTask[]) => void;
}) {
  const [form, setForm] = useState<TaskFormState>(EMPTY_TASK_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FormFeedback>(null);
  const [filterSource, setFilterSource] = useState<"all" | "faculty" | "taken">("all");

  const [editing, setEditing] = useState<FacultyTask | null>(null);
  const [editForm, setEditForm] = useState<TaskFormState>(EMPTY_TASK_FORM);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingEdit, setDeletingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/faculty/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json().catch(() => null)) as {
        item?: FacultyTask;
        error?: string;
      } | null;
      if (!res.ok || !data?.item) {
        const msg = data?.error ?? "Не удалось создать задачу.";
        setFeedback({ type: "error", message: msg });
        toast.error(msg);
        return;
      }
      onChange([data.item, ...items]);
      setForm(EMPTY_TASK_FORM);
      setFeedback({
        type: "success",
        message: `Задача «${data.item.title}» создана и автоматически опубликована в студенческом разделе «Делать».`,
      });
      toast.success("Задача создана и опубликована в «Делать»");
    } catch {
      setFeedback({ type: "error", message: "Ошибка сети при создании задачи." });
      toast.error("Ошибка сети");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/faculty/tasks/${encodeURIComponent(editing.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const data = (await res.json().catch(() => null)) as {
        item?: FacultyTask;
        error?: string;
      } | null;
      if (!res.ok || !data?.item) {
        setEditError(data?.error ?? "Не удалось обновить задачу.");
        return;
      }
      onChange(items.map((t) => (t.id === data.item!.id ? data.item! : t)));
      setEditing(null);
      toast.success("Задача обновлена");
    } catch {
      setEditError("Ошибка сети при обновлении задачи.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteEdit = async () => {
    if (!editing) return;
    setDeletingEdit(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/faculty/tasks/${encodeURIComponent(editing.id)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setEditError(data?.error ?? "Не удалось удалить задачу.");
        return;
      }
      onChange(items.filter((t) => t.id !== editing.id));
      setEditing(null);
      setConfirmDelete(false);
      toast.success("Задача удалена");
    } catch {
      setEditError("Ошибка сети при удалении задачи.");
    } finally {
      setDeletingEdit(false);
    }
  };

  const filtered = items.filter((t) => {
    if (filterSource === "faculty") return t.source === "faculty";
    if (filterSource === "taken") return t.status === "taken";
    return true;
  });

  const facultyCount = items.filter((t) => t.source === "faculty").length;
  const takenCount = items.filter((t) => t.status === "taken").length;

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">Создать задачу для студентов</h2>
          <p className="mt-1 text-xs text-slate-500">
            После сохранения задача автоматически появится в студенческом разделе во вкладке
            «Делать».
          </p>
        </div>

        <TaskFormFields idPrefix="new-task" form={form} onChange={setForm} />

        <StatusBanner feedback={feedback} />

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Публикация...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Создать задачу
              </>
            )}
          </Button>
        </div>
      </form>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Задачи в студенческом разделе «Делать»{" "}
            <span className="font-mono text-slate-400">({filtered.length})</span>
          </h3>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={filterSource === "all" ? "default" : "outline"}
              onClick={() => setFilterSource("all")}
            >
              Все ({items.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filterSource === "faculty" ? "default" : "outline"}
              onClick={() => setFilterSource("faculty")}
            >
              От преподавателей ({facultyCount})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filterSource === "taken" ? "default" : "outline"}
              onClick={() => setFilterSource("taken")}
            >
              Занятые ({takenCount})
            </Button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
            Нет задач по выбранному фильтру.
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {filtered.map((task) => (
              <div
                key={task.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-start sm:px-5"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={task.status === "free" ? "emerald" : "default"}>
                      {task.status === "free" ? "Свободна" : "Занята"}
                    </Badge>
                    {task.source === "faculty" && <Badge variant="blue">От преподавателя</Badge>}
                    {task.contour && <Badge variant="outline">{task.contour}</Badge>}
                    <span className="font-mono text-xs text-slate-400">
                      {task.externalId ? `#${task.externalId}` : task.id}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900">{task.title}</p>
                  <p className="line-clamp-2 text-xs text-slate-600">{task.description}</p>
                  {task.expectedResult && (
                    <p className="text-xs text-slate-500">
                      Ожидаемый результат: {task.expectedResult}
                    </p>
                  )}
                  {task.claimedBy && (
                    <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-xs text-emerald-900">
                      <UserCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span className="font-medium">{task.claimedBy.studentFullName}</span>
                      {task.claimedBy.studentTelegram && (
                        <span>· {task.claimedBy.studentTelegram}</span>
                      )}
                      {task.claimedBy.studentEmail && <span>· {task.claimedBy.studentEmail}</span>}
                      {task.claimedBy.programType && (
                        <span>
                          ·{" "}
                          {PROGRAM_TYPE_LABELS[task.claimedBy.programType as StudentProgramType] ??
                            task.claimedBy.programType}
                        </span>
                      )}
                      {task.claimedBy.studyProgram && (
                        <span>· {task.claimedBy.studyProgram}</span>
                      )}
                      {task.claimedBy.studyYear && <span>· {task.claimedBy.studyYear} курс</span>}
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    setEditing(task);
                    setEditForm(taskToForm(task));
                    setEditError(null);
                    setConfirmDelete(false);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Редактировать
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            setConfirmDelete(false);
          }
        }}
      >
        {editing && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Редактировать задачу</DialogTitle>
              <DialogDescription className="font-mono text-xs">{editing.id}</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveEdit} className="mt-2 space-y-4">
              <TaskFormFields idPrefix="edit-task" form={editForm} onChange={setEditForm} />
              {editError && <StatusBanner feedback={{ type: "error", message: editError }} />}
              <DialogFooter className="flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 sm:justify-between">
                <div>
                  {confirmDelete ? (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-red-300 bg-red-600 text-white hover:bg-red-700 hover:text-white"
                        disabled={deletingEdit || savingEdit}
                        onClick={handleDeleteEdit}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {deletingEdit ? "Удаление..." : "Подтвердить удаление"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={deletingEdit}
                        onClick={() => setConfirmDelete(false)}
                      >
                        Отмена
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      disabled={savingEdit}
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Удалить задачу
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingEdit || deletingEdit}
                    onClick={() => {
                      setEditing(null);
                      setConfirmDelete(false);
                    }}
                  >
                    Отмена
                  </Button>
                  <Button type="submit" disabled={savingEdit || deletingEdit}>
                    {savingEdit ? "Сохранение..." : "Сохранить изменения"}
                  </Button>
                </div>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

export const FACULTY_SECTION_ICONS = {
  papers: FileText,
  graduates: GraduationCap,
  directions: Compass,
  tasks: ListChecks,
  book: BookOpen,
};
