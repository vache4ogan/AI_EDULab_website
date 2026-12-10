"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Copy,
  Database,
  Inbox,
  LogOut,
  Mail,
  PlusCircle,
  TableProperties,
} from "lucide-react";
import { toast } from "sonner";
import { ResearchSubmissionForm } from "@/components/faculty/research-submission-form";
import {
  ResearchCategoryBadge,
  ResearchStatusBadge,
} from "@/components/research/category-badge";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StorageStatus } from "@/lib/api/backend-client";
import {
  APPLICATION_STATUS_LABELS,
  EDUCATION_LEVEL_LABELS,
  ResearchItem,
  StudentApplication,
  TARGET_AUDIENCE_LABELS,
} from "@/lib/types/domain";
import { formatRuDate, formatRuDateTime } from "@/lib/utils";

const CUSTOM_FIELD_LABELS: Record<string, string> = {
  targetVenue: "Целевая площадка",
  degreeLevel: "Уровень ВКР",
  fundingSource: "Финансирование",
  externalMaterialsUrl: "Материалы",
};

interface FacultyPortalClientProps {
  initialResearch: ResearchItem[];
  initialApplications: StudentApplication[];
  storageStatus: StorageStatus;
}

export function FacultyPortalClient({
  initialResearch,
  initialApplications,
  storageStatus,
}: FacultyPortalClientProps) {
  const router = useRouter();
  const [researchItems, setResearchItems] = useState<ResearchItem[]>(initialResearch);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [selectedRecord, setSelectedRecord] = useState<ResearchItem | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<StudentApplication | null>(null);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const response = await fetch("/api/faculty/auth", { method: "DELETE" });
      if (!response.ok) {
        toast.error("Не удалось завершить сессию. Попробуйте снова.");
        return;
      }
      toast.success("Вы вышли из раздела преподавателей");
      router.refresh();
    } catch {
      toast.error("Ошибка сети при выходе из кабинета.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleCreated = (newItem: ResearchItem) => {
    setResearchItems((prev) => [newItem, ...prev.filter((item) => item.id !== newItem.id)]);
    router.refresh();
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} скопирован`);
    } catch {
      toast.error("Не удалось скопировать в буфер обмена");
    }
  };

  const applications = initialApplications;
  const selectedRecordExtras = selectedRecord
    ? Object.entries(selectedRecord.customFields ?? {}).filter(([, v]) => Boolean(v?.trim()))
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Top Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Кабинет преподавателей
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Добавление исследований и задач, управление публичностью и просмотр заявок.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Database className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {storageStatus.mode === "google_sheets" ? "Google Sheets" : "Демо-данные"}
          </span>
          <Button variant="outline" size="sm" onClick={handleLogout} disabled={isLoggingOut}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Выйти
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="create" className="mt-6">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="create">
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            Новая запись
          </TabsTrigger>
          <TabsTrigger value="records">
            <TableProperties className="h-4 w-4" aria-hidden="true" />
            Записи
            <span className="ml-1 font-mono text-xs text-slate-500">{researchItems.length}</span>
          </TabsTrigger>
          <TabsTrigger value="applications">
            <Inbox className="h-4 w-4" aria-hidden="true" />
            Заявки
            <span className="ml-1 font-mono text-xs text-slate-500">{applications.length}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="create">
          <ResearchSubmissionForm onCreated={handleCreated} />
        </TabsContent>

        <TabsContent value="records">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {researchItems.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">Записей пока нет.</p>
            ) : (
              researchItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedRecord(item)}
                  className="group flex w-full flex-col justify-between gap-3 p-4 text-left transition-colors hover:bg-slate-50/80 focus-visible:bg-slate-50 sm:flex-row sm:items-center sm:px-5 cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <span className="block text-sm font-medium text-slate-900 group-hover:text-emerald-800 transition-colors">
                      {item.title}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {item.labName} · {item.supervisorName} ·{" "}
                      <span className="font-mono">{item.id}</span> · {formatRuDate(item.createdAt)}
                    </span>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <ResearchCategoryBadge category={item.category} />
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          item.isPublic ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                        aria-hidden="true"
                      />
                      {item.isPublic ? "Публично" : "Черновик"}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="applications">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {applications.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">Заявок пока нет.</p>
            ) : (
              applications.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedApplication(app)}
                  className="group flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-slate-50/80 focus-visible:bg-slate-50 sm:px-5 cursor-pointer"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-slate-900 group-hover:text-emerald-800 transition-colors">
                        {app.studentFullName}
                      </span>
                      <span className="text-xs text-slate-500">
                        {app.universityName} · {EDUCATION_LEVEL_LABELS[app.educationLevel]}
                      </span>
                      <Badge variant={app.status === "new" ? "emerald" : "blue"}>
                        {APPLICATION_STATUS_LABELS[app.status]}
                      </Badge>
                    </div>

                    <p className="truncate text-xs text-slate-600">
                      {app.researchTitle ? app.researchTitle : "Общая заявка"} ·{" "}
                      {app.labName ?? "Любая лаборатория"}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className="hidden font-mono text-xs text-slate-400 sm:inline">
                      {app.id} · {formatRuDate(app.createdAt)}
                    </span>
                    <ChevronRight
                      className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Record Detail Modal */}
      <Dialog
        open={Boolean(selectedRecord)}
        onOpenChange={(open) => {
          if (!open) setSelectedRecord(null);
        }}
      >
        {selectedRecord && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <ResearchCategoryBadge category={selectedRecord.category} />
                <ResearchStatusBadge status={selectedRecord.status} />
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      selectedRecord.isPublic ? "bg-emerald-500" : "bg-slate-300"
                    }`}
                    aria-hidden="true"
                  />
                  {selectedRecord.isPublic ? "Публично" : "Черновик"}
                </span>
                <span className="font-mono text-xs text-slate-400">{selectedRecord.id}</span>
              </div>
              <DialogTitle className="leading-snug">{selectedRecord.title}</DialogTitle>
              <DialogDescription className="pt-0.5 text-xs text-slate-500">
                {selectedRecord.labName} · {selectedRecord.researchDirection}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-3 space-y-5 text-sm">
              <div>
                <h3 className="text-xs font-medium text-slate-500">Описание</h3>
                <p className="mt-1.5 leading-relaxed text-slate-700 whitespace-pre-line">
                  {selectedRecord.description}
                </p>
              </div>

              <dl className="grid gap-x-6 gap-y-3 border-y border-slate-100 py-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Руководитель</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {selectedRecord.supervisorName}
                    <span className="block text-xs font-normal text-slate-500">
                      {selectedRecord.supervisorRole}
                    </span>
                    <span className="block font-mono text-xs font-normal text-slate-600">
                      {selectedRecord.supervisorContact}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Сроки и доступность</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {selectedRecord.timeline}
                    <span className="block text-xs font-normal text-slate-500">
                      {TARGET_AUDIENCE_LABELS[selectedRecord.targetAudience]}
                    </span>
                    <span className="block text-xs font-normal text-slate-500">
                      {selectedRecord.isOpenForStudents
                        ? "Набор студентов открыт"
                        : "Без набора студентов"}
                    </span>
                  </dd>
                </div>
                {selectedRecordExtras.map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs text-slate-500">{CUSTOM_FIELD_LABELS[key] ?? key}</dt>
                    <dd className="mt-0.5 font-medium text-slate-800 break-words">{value}</dd>
                  </div>
                ))}
              </dl>

              <div>
                <h3 className="text-xs font-medium text-slate-500">Необходимая помощь</h3>
                <p className="mt-1.5 leading-relaxed text-slate-700">
                  {selectedRecord.requiredHelp}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-medium text-slate-500">Ожидаемые результаты</h3>
                <p className="mt-1.5 leading-relaxed text-slate-700">
                  {selectedRecord.expectedOutcomes}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-medium text-slate-500">Навыки</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedRecord.requiredSkills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-slate-100/90 px-2.5 py-1 text-xs text-slate-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <p className="text-xs text-slate-400">
                Создано {formatRuDateTime(selectedRecord.createdAt)}
              </p>
            </div>

            <DialogFooter className="border-t border-slate-100 pt-4">
              <Button variant="outline" onClick={() => setSelectedRecord(null)}>
                Закрыть
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* Application Detail Modal */}
      <Dialog
        open={Boolean(selectedApplication)}
        onOpenChange={(open) => {
          if (!open) setSelectedApplication(null);
        }}
      >
        {selectedApplication && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant={selectedApplication.status === "new" ? "emerald" : "blue"}>
                  {APPLICATION_STATUS_LABELS[selectedApplication.status]}
                </Badge>
                <span className="font-mono text-xs text-slate-400">{selectedApplication.id}</span>
                <span className="text-xs text-slate-400">
                  {formatRuDateTime(selectedApplication.createdAt)}
                </span>
              </div>
              <DialogTitle className="leading-snug">
                {selectedApplication.studentFullName}
              </DialogTitle>
              <DialogDescription className="pt-0.5 text-xs text-slate-500">
                {selectedApplication.universityName} ·{" "}
                {EDUCATION_LEVEL_LABELS[selectedApplication.educationLevel]}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-3 space-y-5 text-sm">
              <dl className="grid gap-x-6 gap-y-3 border-y border-slate-100 py-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Проект / привязка</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {selectedApplication.researchTitle ?? "Общая заявка"}
                    {selectedApplication.researchId && (
                      <span className="block font-mono text-xs font-normal text-slate-500">
                        {selectedApplication.researchId}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Лаборатория и руководитель</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {selectedApplication.labName ?? "Любая подходящая лаборатория"}
                    {selectedApplication.supervisorName && (
                      <span className="block text-xs font-normal text-slate-500">
                        {selectedApplication.supervisorName}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Email студента</dt>
                  <dd className="mt-0.5 flex items-center gap-2">
                    <a
                      href={`mailto:${selectedApplication.studentEmail}`}
                      className="font-mono text-xs font-medium text-emerald-700 hover:underline"
                    >
                      {selectedApplication.studentEmail}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyText(selectedApplication.studentEmail, "Email")}
                      aria-label="Скопировать email"
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </dd>
                </div>
                {([
                  ["Контакт в Telegram", selectedApplication.studentTelegram],
                  ["Программа обучения", selectedApplication.educationProgram],
                  ["Курс", selectedApplication.course],
                ] as const).map(([label, value]) => value && (
                  <div key={label}>
                    <dt className="text-xs text-slate-500">{label}</dt>
                    <dd className="mt-0.5 text-slate-900">{value}</dd>
                  </div>
                ))}
                {selectedApplication.links && (
                  <div>
                    <dt className="text-xs text-slate-500">Ссылки</dt>
                    <dd className="mt-0.5 text-xs text-slate-700 break-words">
                      {selectedApplication.links}
                    </dd>
                  </div>
                )}
              </dl>

              <div>
                <h3 className="text-xs font-medium text-slate-500">Навыки и стек</h3>
                <p className="mt-1.5 leading-relaxed text-slate-700">
                  {selectedApplication.skills}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-medium text-slate-500">Мотивация</h3>
                <p className="mt-1.5 leading-relaxed text-slate-700 whitespace-pre-line">
                  {selectedApplication.motivation}
                </p>
              </div>

              {selectedApplication.currentResearchInfo && (
                <div>
                  <h3 className="text-xs font-medium text-slate-500">Текущее исследование</h3>
                  <p className="mt-1.5 leading-relaxed text-slate-700 whitespace-pre-line">
                    {selectedApplication.currentResearchInfo}
                  </p>
                </div>
              )}
            </div>

            <DialogFooter className="border-t border-slate-100 pt-4">
              <Button variant="outline" onClick={() => setSelectedApplication(null)}>
                Закрыть
              </Button>
              <Button asChild>
                <a href={`mailto:${selectedApplication.studentEmail}`}>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  Написать студенту
                </a>
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
