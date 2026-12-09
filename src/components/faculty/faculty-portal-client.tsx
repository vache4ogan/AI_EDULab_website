"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Inbox,
  LogOut,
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StorageStatus } from "@/lib/storage/repository";
import {
  APPLICATION_STATUS_LABELS,
  EDUCATION_LEVEL_LABELS,
  ResearchItem,
  StudentApplication,
} from "@/lib/types/domain";
import { formatRuDate, formatRuDateTime } from "@/lib/utils";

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
    setResearchItems((prev) => [newItem, ...prev]);
    router.refresh();
  };

  const applications = initialApplications;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Top Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Кабинет преподавателей
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Добавление исследований и задач, управление публичностью и просмотр заявок студентов.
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
            Добавить запись
          </TabsTrigger>
          <TabsTrigger value="records">
            <TableProperties className="h-4 w-4" aria-hidden="true" />
            Записи лабораторий
            <span className="ml-1 rounded-md bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
              {researchItems.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="applications">
            <Inbox className="h-4 w-4" aria-hidden="true" />
            Заявки студентов
            <span className="ml-1 rounded-md bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
              {applications.length}
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="create">
          <ResearchSubmissionForm onCreated={handleCreated} />
        </TabsContent>

        <TabsContent value="records">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-lg">Реестр научных записей</CardTitle>
              <CardDescription>
                Включает как публичные карточки каталога, так и внутренние черновики (скрытые от
                студентов).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {researchItems.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">Записей пока нет.</p>
              ) : (
                researchItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/40 p-4 sm:flex-row sm:items-start"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-medium text-slate-500">
                          {item.id}
                        </span>
                        <ResearchCategoryBadge category={item.category} />
                        <ResearchStatusBadge status={item.status} />
                        {item.isPublic ? (
                          <Badge variant="emerald">
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            Публично
                          </Badge>
                        ) : (
                          <Badge variant="muted">
                            <EyeOff className="h-3 w-3" aria-hidden="true" />
                            Только внутренне
                          </Badge>
                        )}
                      </div>

                      <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-600">
                        {item.labName} · Руководитель: {item.supervisorName} (
                        <span className="font-mono text-slate-500">{item.supervisorContact}</span>)
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-row items-center gap-3 text-xs text-slate-500 sm:flex-col sm:items-end">
                      <span>
                        {item.isOpenForStudents ? "Набор открыт" : "Без набора студентов"}
                      </span>
                      <span>{formatRuDate(item.createdAt)}</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="applications">
          <Card className="border-slate-200">
            <CardHeader>
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="text-lg">Входящие заявки студентов</CardTitle>
                  <CardDescription>
                    Каждая заявка получает уникальный ID, дату и статус. Основная обработка на этапе
                    MVP выполняется ответственными сотрудниками в Google Sheets.
                  </CardDescription>
                </div>
                {storageStatus.mode === "google_sheets" && (
                  <Badge variant="outline" className="w-fit">
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Синхронизация с Google Sheets
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {applications.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">Заявок пока нет.</p>
              ) : (
                applications.map((app) => (
                  <div
                    key={app.id}
                    className="rounded-xl border border-slate-200/90 bg-white p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-emerald-800">
                          {app.id}
                        </span>
                        <Badge variant={app.status === "new" ? "emerald" : "blue"}>
                          {APPLICATION_STATUS_LABELS[app.status]}
                        </Badge>
                        <Badge variant="outline">
                          {app.applicationType === "project"
                            ? "На конкретный проект"
                            : app.applicationType === "ongoing_research"
                              ? "Уже ведёт исследование"
                              : "Общая заявка"}
                        </Badge>
                      </div>
                      <span className="text-xs text-slate-400">
                        {formatRuDateTime(app.createdAt)}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {app.studentFullName}{" "}
                        <span className="font-normal text-slate-500">
                          · {app.universityName} ({EDUCATION_LEVEL_LABELS[app.educationLevel]})
                        </span>
                      </p>
                      <p className="text-xs text-slate-600">
                        Email: <span className="font-mono">{app.studentEmail}</span>
                        {app.links && (
                          <>
                            {" "}
                            · Ссылки: <span className="text-slate-700">{app.links}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-1">
                      <p className="text-slate-700">
                        <span className="font-medium text-slate-900">Привязка:</span>{" "}
                        {app.researchTitle
                          ? `${app.researchTitle} (${app.researchId})`
                          : "Без привязки к конкретной карточке"}
                      </p>
                      <p className="text-slate-600">
                        Лаборатория: {app.labName ?? "Не указана"}
                        {app.supervisorName ? ` · Руководитель: ${app.supervisorName}` : ""}
                      </p>
                    </div>

                    {app.currentResearchInfo && (
                      <p className="text-xs text-slate-700">
                        <span className="font-medium text-slate-900">Текущее исследование:</span>{" "}
                        {app.currentResearchInfo}
                      </p>
                    )}

                    <p className="text-xs text-slate-700">
                      <span className="font-medium text-slate-900">Навыки:</span> {app.skills}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      <span className="font-medium text-slate-900">Мотивация:</span>{" "}
                      {app.motivation}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
