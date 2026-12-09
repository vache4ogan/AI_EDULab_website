"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Database, Inbox, LogOut, PlusCircle, TableProperties } from "lucide-react";
import { toast } from "sonner";
import { ResearchSubmissionForm } from "@/components/faculty/research-submission-form";
import { ResearchCategoryBadge } from "@/components/research/category-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 p-4 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-center sm:px-5"
                >
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-sm font-medium text-slate-900">{item.title}</h2>
                    <p className="text-xs text-slate-500">
                      {item.labName} · {item.supervisorName} ({item.supervisorContact}) ·{" "}
                      <span className="font-mono">{item.id}</span> · {formatRuDate(item.createdAt)}
                    </p>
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
                  </div>
                </div>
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
                <div
                  key={app.id}
                  className="space-y-2 p-4 transition-colors hover:bg-slate-50/60 sm:px-5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">
                        {app.studentFullName}
                      </span>
                      <span className="text-xs text-slate-500">
                        {app.universityName} · {EDUCATION_LEVEL_LABELS[app.educationLevel]}
                      </span>
                      <Badge variant={app.status === "new" ? "emerald" : "blue"}>
                        {APPLICATION_STATUS_LABELS[app.status]}
                      </Badge>
                    </div>
                    <span className="font-mono text-xs text-slate-400">
                      {app.id} · {formatRuDateTime(app.createdAt)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600">
                    {app.researchTitle ? (
                      <>
                        <span className="font-medium text-slate-800">{app.researchTitle}</span> ·{" "}
                      </>
                    ) : (
                      <>Общая заявка · </>
                    )}
                    {app.labName ?? "Любая лаборатория"} ·{" "}
                    <span className="font-mono">{app.studentEmail}</span>
                    {app.links ? ` · ${app.links}` : ""}
                  </p>

                  <p className="text-xs text-slate-600">
                    <span className="text-slate-400">Навыки:</span> {app.skills}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600">{app.motivation}</p>
                  {app.currentResearchInfo && (
                    <p className="text-xs text-slate-600">
                      <span className="text-slate-400">Текущее исследование:</span>{" "}
                      {app.currentResearchInfo}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
