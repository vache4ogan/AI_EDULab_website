"use client";

import { FormEvent, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import {
  INNOPOLIS_PROGRAMS_BY_TYPE,
  PROGRAM_TYPE_LABELS,
  STUDY_YEARS_BY_TYPE,
  StudentProgramType,
} from "@/lib/types/portal";

interface ClaimModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: "task" | "topic";
  itemId: string | null;
  itemTitle: string;
  onClaimed: () => void;
}

export function ClaimModal({
  open,
  onOpenChange,
  kind,
  itemId,
  itemTitle,
  onClaimed,
}: ClaimModalProps) {
  const [fullName, setFullName] = useState("");
  const [telegram, setTelegram] = useState("");
  const [email, setEmail] = useState("");
  const [programType, setProgramType] = useState<StudentProgramType>("bachelor");
  const [studyProgram, setStudyProgram] = useState(INNOPOLIS_PROGRAMS_BY_TYPE.bachelor[0]);
  const [studyYear, setStudyYear] = useState("1");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availablePrograms = INNOPOLIS_PROGRAMS_BY_TYPE[programType];
  const availableYears = STUDY_YEARS_BY_TYPE[programType];

  const handleProgramTypeChange = (nextType: StudentProgramType) => {
    setProgramType(nextType);
    setStudyProgram(INNOPOLIS_PROGRAMS_BY_TYPE[nextType][0]);
    const nextYears = STUDY_YEARS_BY_TYPE[nextType];
    if (!nextYears.includes(studyYear)) {
      setStudyYear(nextYears[0]);
    }
  };

  const resetForm = () => {
    setFullName("");
    setTelegram("");
    setEmail("");
    setProgramType("bachelor");
    setStudyProgram(INNOPOLIS_PROGRAMS_BY_TYPE.bachelor[0]);
    setStudyYear("1");
    setComment("");
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!itemId || submitting) return;

    if (fullName.trim().length < 2) {
      setError("Укажите ваши ФИО (минимум 2 символа).");
      return;
    }
    if (!telegram.trim() && !email.trim()) {
      setError("Укажите контакт в Telegram или email.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const endpoint =
        kind === "task"
          ? `/api/students/tasks/${encodeURIComponent(itemId)}/claim`
          : `/api/students/topics/${encodeURIComponent(itemId)}/claim`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentFullName: fullName.trim(),
          studentTelegram: telegram.trim(),
          studentEmail: email.trim(),
          university: "Университет Иннополис",
          educationLevel: programType,
          programType,
          studyProgram,
          studyYear,
          comment: comment.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (res.status === 409) {
        const msg = data.error ?? "Эту запись уже забрал другой студент.";
        setError(msg);
        toast.error(msg);
        onClaimed();
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Не удалось отправить форму. Попробуйте снова.");
        return;
      }

      toast.success(
        kind === "task"
          ? "Задача закреплена за вами! Она перемещена в список занятых."
          : "Тема закреплена за вами! Она перемещена в список занятых.",
      );
      resetForm();
      onOpenChange(false);
      onClaimed();
    } catch {
      setError("Ошибка сети. Проверьте подключение и повторите попытку.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open && Boolean(itemId)}
      onOpenChange={(next) => {
        if (submitting) return;
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {kind === "task" ? "Забрать задачу" : "Забрать исследовательскую тему"}
          </DialogTitle>
          <DialogDescription className="space-y-1 text-xs text-slate-600">
            <span className="block font-medium text-slate-800">{itemTitle}</span>
            <span className="block text-slate-500">
              Пока только для студентов Университета Иннополис.
            </span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-2 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="claim-fullname">ФИО *</Label>
            <Input
              id="claim-fullname"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Иванов Иван Иванович"
              required
              disabled={submitting}
            />
          </div>

          <p className="text-xs text-slate-600">Укажите хотя бы один контакт.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="claim-tg">Контакт в Telegram</Label>
              <Input
                id="claim-tg"
                value={telegram}
                onChange={(e) => setTelegram(e.target.value)}
                placeholder="@username"
                disabled={submitting}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="claim-email">Email</Label>
              <Input
                id="claim-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="i.ivanov@innopolis.university"
                disabled={submitting}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="claim-program-type">Тип программы *</Label>
              <Select
                id="claim-program-type"
                value={programType}
                onChange={(e) => handleProgramTypeChange(e.target.value as StudentProgramType)}
                disabled={submitting}
              >
                {(Object.keys(PROGRAM_TYPE_LABELS) as StudentProgramType[]).map((key) => (
                  <option key={key} value={key}>
                    {PROGRAM_TYPE_LABELS[key]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="claim-year">Курс *</Label>
              <Select
                id="claim-year"
                value={studyYear}
                onChange={(e) => setStudyYear(e.target.value)}
                disabled={submitting}
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y} курс
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="claim-program">Программа обучения *</Label>
            <Select
              id="claim-program"
              value={studyProgram}
              onChange={(e) => setStudyProgram(e.target.value)}
              disabled={submitting}
            >
              {availablePrograms.map((prog) => (
                <option key={prog} value={prog}>
                  {prog}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="claim-comment">Комментарий (необязательно)</Label>
            <Textarea
              id="claim-comment"
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Стек, опыт или вопросы по задаче/теме..."
              disabled={submitting}
            />
          </div>

          {error && (
            <p
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              role="alert"
            >
              {error}
            </p>
          )}

          <DialogFooter className="border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Отмена
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Сохраняю…
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Забрать!
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
