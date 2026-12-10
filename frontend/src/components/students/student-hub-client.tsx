"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Hammer,
  Lock,
  RotateCcw,
  Search,
  User,
} from "lucide-react";
import { ClaimModal } from "@/components/students/claim-modal";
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
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  PublicStudentTask,
  PublicStudentTopic,
  StudentTasksResponse,
  StudentTopicsResponse,
} from "@/lib/types/portal";
import { cn, formatRuDate } from "@/lib/utils";

type StatusFilter = "all" | "free" | "taken";

interface BacklogRowProps {
  title: string;
  description: string;
  group: string;
  supervisor: string;
  status: "free" | "taken";
  onDetails: () => void;
  onClaim?: () => void;
}

function BacklogRow({ title, description, group, supervisor, status, onDetails, onClaim }: BacklogRowProps) {
  return (
    <article
      className={cn(
        "grid gap-4 rounded-2xl border border-slate-200 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6 sm:px-5",
        status === "free" ? "bg-white shadow-xs" : "bg-slate-50/75",
      )}
    >
      <div className="min-w-0">
        <h3 className="wrap-break-word text-base font-semibold leading-snug text-slate-900">{title}</h3>
        {description && status === "free" && (
          <p className="mt-1 line-clamp-1 text-sm text-slate-600">{description}</p>
        )}
        {(group || supervisor || status === "taken") && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {status === "taken" && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Lock className="size-3.5" aria-hidden="true" />
                Занято
              </span>
            )}
            {group && (
              <Badge variant="outline" className="max-w-full whitespace-normal wrap-break-word bg-white">
                {group}
              </Badge>
            )}
            {supervisor && (
              <span className="inline-flex max-w-full items-center gap-1.5 text-xs text-slate-600">
                <User className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="wrap-break-word">{supervisor}</span>
              </span>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="min-h-11 sm:min-h-10" onClick={onDetails}>
          Подробнее <span className="sr-only">о записи «{title}»</span>
        </Button>
        {onClaim && (
          <Button className="min-h-11 sm:min-h-10" onClick={onClaim}>
            Забрать!
          </Button>
        )}
      </div>
    </article>
  );
}

function filterTaskList(
  items: PublicStudentTask[],
  search: string,
  contour: string,
  supervisor: string,
): PublicStudentTask[] {
  const q = search.trim().toLowerCase();
  return items.filter((item) => {
    if (contour !== "all" && item.contour !== contour) return false;
    if (supervisor !== "all" && item.supervisorName !== supervisor) return false;
    if (!q) return true;
    return [
      item.externalId ?? "",
      item.title,
      item.description,
      item.expectedResult,
      item.contour,
      item.supervisorName,
      item.additionalInfo,
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

function filterTopicList(
  items: PublicStudentTopic[],
  search: string,
  direction: string,
  supervisor: string,
): PublicStudentTopic[] {
  const q = search.trim().toLowerCase();
  return items.filter((item) => {
    if (direction !== "all" && item.direction !== direction) return false;
    if (supervisor !== "all" && !item.potentialSupervisors.includes(supervisor)) return false;
    if (!q) return true;
    return [
      item.externalId ?? "",
      item.title,
      item.direction,
      item.potentialSupervisors,
      item.specialtyCode,
      item.description,
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });
}

interface StudentHubClientProps {
  initialTasks: StudentTasksResponse;
  initialTopics: StudentTopicsResponse;
}

export function StudentHubClient({ initialTasks, initialTopics }: StudentHubClientProps) {
  const router = useRouter();
  const [tasksData, setTasksData] = useState<StudentTasksResponse>(initialTasks);
  const [topicsData, setTopicsData] = useState<StudentTopicsResponse>(initialTopics);

  const [taskSearch, setTaskSearch] = useState("");
  const [taskContour, setTaskContour] = useState("all");
  const [taskSupervisor, setTaskSupervisor] = useState("all");
  const [taskStatusFilter, setTaskStatusFilter] = useState<StatusFilter>("all");

  const [topicSearch, setTopicSearch] = useState("");
  const [topicDirection, setTopicDirection] = useState("all");
  const [topicSupervisor, setTopicSupervisor] = useState("all");
  const [topicStatusFilter, setTopicStatusFilter] = useState<StatusFilter>("all");

  const [detailTask, setDetailTask] = useState<PublicStudentTask | null>(null);
  const [detailTopic, setDetailTopic] = useState<PublicStudentTopic | null>(null);

  const [claimState, setClaimState] = useState<{
    open: boolean;
    kind: "task" | "topic";
    id: string | null;
    title: string;
  }>({ open: false, kind: "task", id: null, title: "" });

  const refreshData = async () => {
    try {
      const [tasksRes, topicsRes] = await Promise.all([
        fetch("/api/students/tasks", { cache: "no-store" }),
        fetch("/api/students/topics", { cache: "no-store" }),
      ]);
      if (tasksRes.ok) {
        setTasksData((await tasksRes.json()) as StudentTasksResponse);
      }
      if (topicsRes.ok) {
        setTopicsData((await topicsRes.json()) as StudentTopicsResponse);
      }
      router.refresh();
    } catch {
      // Keep current state if network briefly fails
    }
  };

  const contours = useMemo(() => {
    const s = new Set<string>();
    [...tasksData.free, ...tasksData.taken].forEach((t) => {
      if (t.contour) s.add(t.contour);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, "ru"));
  }, [tasksData]);

  const taskSupervisors = useMemo(() => {
    const s = new Set<string>();
    [...tasksData.free, ...tasksData.taken].forEach((t) => {
      if (t.supervisorName) s.add(t.supervisorName);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, "ru"));
  }, [tasksData]);

  const directions = useMemo(() => {
    const s = new Set<string>();
    [...topicsData.free, ...topicsData.taken].forEach((t) => {
      if (t.direction) s.add(t.direction);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, "ru"));
  }, [topicsData]);

  const topicSupervisors = useMemo(() => {
    const s = new Set<string>();
    [...topicsData.free, ...topicsData.taken].forEach((t) => {
      if (t.potentialSupervisors) s.add(t.potentialSupervisors);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, "ru"));
  }, [topicsData]);

  const freeTasks = useMemo(
    () => filterTaskList(tasksData.free, taskSearch, taskContour, taskSupervisor),
    [tasksData.free, taskSearch, taskContour, taskSupervisor],
  );
  const takenTasks = useMemo(
    () => filterTaskList(tasksData.taken, taskSearch, taskContour, taskSupervisor),
    [tasksData.taken, taskSearch, taskContour, taskSupervisor],
  );
  const freeTopics = useMemo(
    () => filterTopicList(topicsData.free, topicSearch, topicDirection, topicSupervisor),
    [topicsData.free, topicSearch, topicDirection, topicSupervisor],
  );
  const takenTopics = useMemo(
    () => filterTopicList(topicsData.taken, topicSearch, topicDirection, topicSupervisor),
    [topicsData.taken, topicSearch, topicDirection, topicSupervisor],
  );

  const hasTaskFilters =
    Boolean(taskSearch.trim()) ||
    taskContour !== "all" ||
    taskSupervisor !== "all" ||
    taskStatusFilter !== "all";

  const hasTopicFilters =
    Boolean(topicSearch.trim()) ||
    topicDirection !== "all" ||
    topicSupervisor !== "all" ||
    topicStatusFilter !== "all";

  const openClaim = (kind: "task" | "topic", id: string, title: string) => {
    setDetailTask(null);
    setDetailTopic(null);
    setClaimState({ open: true, kind, id, title });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-12 lg:px-8">
      <header className="rounded-3xl border border-[#d3e4d6] bg-[#eaf4eb] px-5 py-6 sm:px-8 sm:py-8">
        <h1 className="text-3xl font-semibold tracking-[-0.045em] text-slate-950 sm:text-5xl">
          Студентам
        </h1>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-slate-700 sm:text-base">
          Выберите свободную задачу или тему для исследования.
        </p>
      </header>

      <Tabs defaultValue="do" className="mt-5 sm:mt-7">
        <TabsList
          aria-label="Варианты участия"
          className="grid h-auto w-full grid-cols-2 gap-1 rounded-2xl border-slate-200 bg-slate-100/75 sm:w-fit"
        >
          <TabsTrigger value="do" className="min-h-11 min-w-0 gap-1.5 rounded-xl px-2 text-sm sm:gap-2 sm:px-4">
            <Hammer className="hidden size-4 sm:block" aria-hidden="true" />
            Делать
            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs tabular-nums text-emerald-800">
              <span className="sr-only">Доступно </span>{tasksData.free.length}<span className="sr-only"> задач</span>
            </span>
          </TabsTrigger>
          <TabsTrigger value="research" className="min-h-11 min-w-0 gap-1.5 rounded-xl px-2 text-sm sm:gap-2 sm:px-4">
            <FlaskConical className="hidden size-4 sm:block" aria-hidden="true" />
            Исследовать
            <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs tabular-nums text-emerald-800">
              <span className="sr-only">Доступно </span>{topicsData.free.length}<span className="sr-only"> тем</span>
            </span>
          </TabsTrigger>
        </TabsList>

        {/* ================= Вкладка «Делать» ================= */}
        <TabsContent value="do" className="mt-5 space-y-6">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
              <div className="relative col-span-2 sm:col-span-3 lg:col-span-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  type="search"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  aria-label="Поиск задач"
                  placeholder="Задача или преподаватель"
                  className="pl-9"
                />
              </div>
              <div className="min-w-0">
                <Select
                  aria-label="Тип / контур"
                  value={taskContour}
                  onChange={(e) => setTaskContour(e.target.value)}
                >
                  <option value="all">Все типы</option>
                  {contours.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="min-w-0">
                <Select
                  aria-label="Статус"
                  className="text-sm"
                  value={taskStatusFilter}
                  onChange={(e) => setTaskStatusFilter(e.target.value as StatusFilter)}
                >
                  <option value="all">Любой статус</option>
                  <option value="free">Свободные</option>
                  <option value="taken">Занятые</option>
                </Select>
              </div>
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <Select
                  aria-label="Преподаватель"
                  value={taskSupervisor}
                  onChange={(e) => setTaskSupervisor(e.target.value)}
                >
                  <option value="all">Все преподаватели</option>
                  {taskSupervisors.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {hasTaskFilters && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                <span>
                  Найдено: {taskStatusFilter === "taken" ? 0 : freeTasks.length} свободных,{" "}
                  {taskStatusFilter === "free" ? 0 : takenTasks.length} занятых
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTaskSearch("");
                    setTaskContour("all");
                    setTaskSupervisor("all");
                    setTaskStatusFilter("all");
                  }}
                  className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Сбросить фильтры
                </button>
              </div>
            )}
          </div>

          {/* Свободные задачи */}
          {taskStatusFilter !== "taken" && (
            <section aria-labelledby="free-tasks-heading" className="space-y-2.5">
              <h2 id="free-tasks-heading" className="text-lg font-semibold tracking-tight text-slate-900">
                Свободные задачи ({freeTasks.length})
              </h2>

              {freeTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-sm text-slate-500">
                  Свободных задач по выбранным фильтрам нет.
                </div>
              ) : (
                <div className="grid gap-2.5">
                  {freeTasks.map((task) => (
                    <BacklogRow
                      key={task.id}
                      title={task.title}
                      description={task.description}
                      group={task.contour}
                      supervisor={task.supervisorName}
                      status={task.status}
                      onDetails={() => setDetailTask(task)}
                      onClaim={() => openClaim("task", task.id, task.title)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Занятые задачи */}
          {taskStatusFilter !== "free" && (
            <section
              aria-labelledby="taken-tasks-heading"
              className="space-y-2.5 border-t border-slate-200 pt-5"
            >
              <h2 id="taken-tasks-heading" className="text-base font-semibold text-slate-700">
                Занятые задачи ({takenTasks.length})
              </h2>

              {takenTasks.length === 0 ? (
                <p className="text-sm text-slate-500">Пока нет занятых задач.</p>
              ) : (
                <div className="grid gap-2.5">
                  {takenTasks.map((task) => (
                    <BacklogRow
                      key={task.id}
                      title={task.title}
                      description={task.description}
                      group={task.contour}
                      supervisor={task.supervisorName}
                      status={task.status}
                      onDetails={() => setDetailTask(task)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </TabsContent>

        {/* ================= Вкладка «Исследовать» ================= */}
        <TabsContent value="research" className="mt-5 space-y-6">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
              <div className="relative col-span-2 sm:col-span-3 lg:col-span-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  type="search"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  aria-label="Поиск тем"
                  placeholder="Тема, направление или руководитель"
                  className="pl-9"
                />
              </div>
              <div className="min-w-0">
                <Select
                  aria-label="Направление"
                  value={topicDirection}
                  onChange={(e) => setTopicDirection(e.target.value)}
                >
                  <option value="all">Все направления</option>
                  {directions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="min-w-0">
                <Select
                  aria-label="Статус"
                  className="text-sm"
                  value={topicStatusFilter}
                  onChange={(e) => setTopicStatusFilter(e.target.value as StatusFilter)}
                >
                  <option value="all">Любой статус</option>
                  <option value="free">Свободные</option>
                  <option value="taken">Занятые</option>
                </Select>
              </div>
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <Select
                  aria-label="Руководитель"
                  value={topicSupervisor}
                  onChange={(e) => setTopicSupervisor(e.target.value)}
                >
                  <option value="all">Все руководители</option>
                  {topicSupervisors.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {hasTopicFilters && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
                <span>
                  Найдено: {topicStatusFilter === "taken" ? 0 : freeTopics.length} свободных,{" "}
                  {topicStatusFilter === "free" ? 0 : takenTopics.length} занятых
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTopicSearch("");
                    setTopicDirection("all");
                    setTopicSupervisor("all");
                    setTopicStatusFilter("all");
                  }}
                  className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Сбросить фильтры
                </button>
              </div>
            )}
          </div>

          {/* Свободные темы */}
          {topicStatusFilter !== "taken" && (
            <section aria-labelledby="free-topics-heading" className="space-y-2.5">
              <h2 id="free-topics-heading" className="text-lg font-semibold tracking-tight text-slate-900">
                Свободные темы ({freeTopics.length})
              </h2>

              {freeTopics.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-sm text-slate-500">
                  Свободных исследовательских тем по выбранным фильтрам нет.
                </div>
              ) : (
                <div className="grid gap-2.5">
                  {freeTopics.map((topic) => (
                    <BacklogRow
                      key={topic.id}
                      title={topic.title}
                      description={topic.description}
                      group={topic.direction}
                      supervisor={topic.potentialSupervisors}
                      status={topic.status}
                      onDetails={() => setDetailTopic(topic)}
                      onClaim={() => openClaim("topic", topic.id, topic.title)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Занятые темы */}
          {topicStatusFilter !== "free" && (
            <section
              aria-labelledby="taken-topics-heading"
              className="space-y-2.5 border-t border-slate-200 pt-5"
            >
              <h2 id="taken-topics-heading" className="text-base font-semibold text-slate-700">
                Занятые темы ({takenTopics.length})
              </h2>

              {takenTopics.length === 0 ? (
                <p className="text-sm text-slate-500">Пока нет занятых тем.</p>
              ) : (
                <div className="grid gap-2.5">
                  {takenTopics.map((topic) => (
                    <BacklogRow
                      key={topic.id}
                      title={topic.title}
                      description={topic.description}
                      group={topic.direction}
                      supervisor={topic.potentialSupervisors}
                      status={topic.status}
                      onDetails={() => setDetailTopic(topic)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </TabsContent>
      </Tabs>

      {/* Модалка подробностей задачи */}
      <Dialog open={Boolean(detailTask)} onOpenChange={(o) => !o && setDetailTask(null)}>
        {detailTask && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {detailTask.contour && <Badge variant="outline">{detailTask.contour}</Badge>}
                {detailTask.status === "taken" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Занято
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Свободна
                  </span>
                )}
              </div>
              <DialogTitle>{detailTask.title}</DialogTitle>
              {detailTask.supervisorName && (
                <DialogDescription className="text-xs text-slate-500">
                  Преподаватель: {detailTask.supervisorName}
                </DialogDescription>
              )}
            </DialogHeader>

            <div className="mt-3 space-y-4 text-sm">
              <div>
                <h4 className="text-xs font-medium text-slate-500">Описание</h4>
                <p className="mt-1 leading-relaxed text-slate-700 whitespace-pre-line">
                  {detailTask.description}
                </p>
              </div>
              {detailTask.expectedResult && (
                <div>
                  <h4 className="text-xs font-medium text-slate-500">Ожидаемый результат</h4>
                  <p className="mt-1 leading-relaxed text-slate-700 whitespace-pre-line">
                    {detailTask.expectedResult}
                  </p>
                </div>
              )}
              {detailTask.additionalInfo && (
                <div>
                  <h4 className="text-xs font-medium text-slate-500">Дополнительная информация</h4>
                  <p className="mt-1 leading-relaxed text-slate-700 whitespace-pre-line">
                    {detailTask.additionalInfo}
                  </p>
                </div>
              )}
              {detailTask.takenAt && (
                <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
                  Взята в работу: {formatRuDate(detailTask.takenAt)}
                </p>
              )}
            </div>

            <DialogFooter className="border-t border-slate-100 pt-4">
              <Button variant="outline" onClick={() => setDetailTask(null)}>
                Закрыть
              </Button>
              {(detailTask.status === "free" || detailTask.canResubmit) ? (
                <Button onClick={() => openClaim("task", detailTask.id, detailTask.title)}>
                  {detailTask.canResubmit ? "Обновить заявку" : "Забрать!"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button variant="secondary" disabled>
                  Уже занято
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* Модалка подробностей исследовательской темы */}
      <Dialog open={Boolean(detailTopic)} onOpenChange={(o) => !o && setDetailTopic(null)}>
        {detailTopic && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant="emerald">{detailTopic.direction || "Исследование"}</Badge>
                {detailTopic.specialtyCode && (
                  <Badge variant="outline">{detailTopic.specialtyCode}</Badge>
                )}
                {detailTopic.status === "taken" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Занято
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Свободна
                  </span>
                )}
              </div>
              <DialogTitle>{detailTopic.title}</DialogTitle>
              {detailTopic.potentialSupervisors && (
                <DialogDescription className="text-xs text-slate-500">
                  Руководитель: {detailTopic.potentialSupervisors}
                </DialogDescription>
              )}
            </DialogHeader>

            <div className="mt-3 space-y-4 text-sm">
              <div>
                <h4 className="text-xs font-medium text-slate-500">Описание</h4>
                <p className="mt-1 leading-relaxed text-slate-700 whitespace-pre-line">
                  {detailTopic.description}
                </p>
              </div>
              {detailTopic.expectedResult && (
                <div>
                  <h4 className="text-xs font-medium text-slate-500">Ожидаемый результат</h4>
                  <p className="mt-1 leading-relaxed text-slate-700 whitespace-pre-line">
                    {detailTopic.expectedResult}
                  </p>
                </div>
              )}
              {detailTopic.takenAt && (
                <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
                  Взята в работу: {formatRuDate(detailTopic.takenAt)}
                </p>
              )}
            </div>

            <DialogFooter className="border-t border-slate-100 pt-4">
              <Button variant="outline" onClick={() => setDetailTopic(null)}>
                Закрыть
              </Button>
              {(detailTopic.status === "free" || detailTopic.canResubmit) ? (
                <Button onClick={() => openClaim("topic", detailTopic.id, detailTopic.title)}>
                  {detailTopic.canResubmit ? "Обновить заявку" : "Забрать!"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button variant="secondary" disabled>
                  Уже занято
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      <ClaimModal
        open={claimState.open}
        onOpenChange={(open) => setClaimState((prev) => ({ ...prev, open }))}
        kind={claimState.kind}
        itemId={claimState.id}
        itemTitle={claimState.title}
        onClaimed={refreshData}
      />
    </div>
  );
}
