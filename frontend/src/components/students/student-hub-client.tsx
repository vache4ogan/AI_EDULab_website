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
  Sparkles,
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
import { formatRuDate } from "@/lib/utils";

type StatusFilter = "all" | "free" | "taken";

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
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Студентам
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Выберите свободную задачу или исследовательскую тему и нажмите «Забрать!».
        </p>
      </div>

      <Tabs defaultValue="do" className="mt-6">
        <TabsList className="w-full justify-start sm:w-auto">
          <TabsTrigger value="do">
            <Hammer className="h-4 w-4" aria-hidden="true" />
            Делать
            <span className="ml-1.5 font-mono text-xs text-slate-500">
              {tasksData.free.length}/{tasksData.total}
            </span>
          </TabsTrigger>
          <TabsTrigger value="research">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            Исследовать
            <span className="ml-1.5 font-mono text-xs text-slate-500">
              {topicsData.free.length}/{topicsData.total}
            </span>
          </TabsTrigger>
        </TabsList>

        {/* ================= Вкладка «Делать» ================= */}
        <TabsContent value="do" className="mt-5 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-12">
              <div className="relative sm:col-span-5">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  type="search"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Поиск задачи или преподавателя..."
                  className="pl-9"
                />
              </div>
              <div className="sm:col-span-3">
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
              <div className="sm:col-span-2">
                <Select
                  aria-label="Преподаватель"
                  value={taskSupervisor}
                  onChange={(e) => setTaskSupervisor(e.target.value)}
                >
                  <option value="all">Все препы</option>
                  {taskSupervisors.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Select
                  aria-label="Статус"
                  value={taskStatusFilter}
                  onChange={(e) => setTaskStatusFilter(e.target.value as StatusFilter)}
                >
                  <option value="all">Все</option>
                  <option value="free">Свободные</option>
                  <option value="taken">Занятые</option>
                </Select>
              </div>
            </div>

            {hasTaskFilters && (
              <div className="flex items-center justify-between text-xs text-slate-500">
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

          {/* Свободные задачи — узкие плашки */}
          {taskStatusFilter !== "taken" && (
            <section aria-labelledby="free-tasks-heading" className="space-y-2.5">
              <h2 id="free-tasks-heading" className="text-sm font-semibold text-slate-900">
                Свободные задачи ({freeTasks.length})
              </h2>

              {freeTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-sm text-slate-500">
                  Свободных задач по выбранным фильтрам нет.
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                  {freeTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center"
                    >
                      <button
                        type="button"
                        onClick={() => setDetailTask(task)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-slate-900 hover:text-emerald-800">
                            {task.title}
                          </span>
                          {task.contour && (
                            <Badge variant="outline" className="text-[11px]">
                              {task.contour}
                            </Badge>
                          )}
                        </div>
                        <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                          <User className="h-3 w-3 text-slate-400" aria-hidden="true" />
                          {task.supervisorName || "Преподаватель не указан"}
                        </span>
                      </button>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDetailTask(task)}
                        >
                          Подробнее
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => openClaim("task", task.id, task.title)}
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          Забрать!
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Занятые задачи — узкие плашки ниже */}
          {taskStatusFilter !== "free" && (
            <section
              aria-labelledby="taken-tasks-heading"
              className="space-y-2.5 border-t border-slate-200 pt-5"
            >
              <h2 id="taken-tasks-heading" className="text-sm font-semibold text-slate-600">
                Занятые задачи ({takenTasks.length})
              </h2>

              {takenTasks.length === 0 ? (
                <p className="text-xs text-slate-400">Пока нет занятых задач.</p>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/60 divide-y divide-slate-200/60">
                  {takenTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <button
                        type="button"
                        onClick={() => setDetailTask(task)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Занято
                          </span>
                          <span className="text-sm font-medium text-slate-700">{task.title}</span>
                          {task.contour && (
                            <Badge variant="outline" className="text-[11px] text-slate-500">
                              {task.contour}
                            </Badge>
                          )}
                        </div>
                        {task.supervisorName && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                            <User className="h-3 w-3 text-slate-400" aria-hidden="true" />
                            {task.supervisorName}
                          </span>
                        )}
                      </button>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDetailTask(task)}
                        >
                          Подробнее
                        </Button>
                        <Button variant="secondary" size="sm" disabled>
                          Занято
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </TabsContent>

        {/* ================= Вкладка «Исследовать» ================= */}
        <TabsContent value="research" className="mt-5 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
            <div className="grid gap-2.5 sm:grid-cols-12">
              <div className="relative sm:col-span-5">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  type="search"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder="Поиск темы, направления, руководителя..."
                  className="pl-9"
                />
              </div>
              <div className="sm:col-span-3">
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
              <div className="sm:col-span-2">
                <Select
                  aria-label="Руководитель"
                  value={topicSupervisor}
                  onChange={(e) => setTopicSupervisor(e.target.value)}
                >
                  <option value="all">Все препы</option>
                  {topicSupervisors.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Select
                  aria-label="Статус"
                  value={topicStatusFilter}
                  onChange={(e) => setTopicStatusFilter(e.target.value as StatusFilter)}
                >
                  <option value="all">Все</option>
                  <option value="free">Свободные</option>
                  <option value="taken">Занятые</option>
                </Select>
              </div>
            </div>

            {hasTopicFilters && (
              <div className="flex items-center justify-between text-xs text-slate-500">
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

          {/* Свободные темы — узкие плашки */}
          {topicStatusFilter !== "taken" && (
            <section aria-labelledby="free-topics-heading" className="space-y-2.5">
              <h2 id="free-topics-heading" className="text-sm font-semibold text-slate-900">
                Свободные темы ({freeTopics.length})
              </h2>

              {freeTopics.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-sm text-slate-500">
                  Свободных исследовательских тем по выбранным фильтрам нет.
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                  {freeTopics.map((topic) => (
                    <div
                      key={topic.id}
                      className="flex flex-col justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center"
                    >
                      <button
                        type="button"
                        onClick={() => setDetailTopic(topic)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-slate-900 hover:text-emerald-800">
                            {topic.title}
                          </span>
                          {topic.direction && (
                            <Badge variant="emerald" className="text-[11px]">
                              {topic.direction}
                            </Badge>
                          )}
                        </div>
                        {topic.potentialSupervisors && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                            <User className="h-3 w-3 text-slate-400" aria-hidden="true" />
                            {topic.potentialSupervisors}
                          </span>
                        )}
                      </button>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDetailTopic(topic)}
                        >
                          Подробнее
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => openClaim("topic", topic.id, topic.title)}
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          Забрать!
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Занятые темы — узкие плашки ниже */}
          {topicStatusFilter !== "free" && (
            <section
              aria-labelledby="taken-topics-heading"
              className="space-y-2.5 border-t border-slate-200 pt-5"
            >
              <h2 id="taken-topics-heading" className="text-sm font-semibold text-slate-600">
                Занятые темы ({takenTopics.length})
              </h2>

              {takenTopics.length === 0 ? (
                <p className="text-xs text-slate-400">Пока нет занятых тем.</p>
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/60 divide-y divide-slate-200/60">
                  {takenTopics.map((topic) => (
                    <div
                      key={topic.id}
                      className="flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <button
                        type="button"
                        onClick={() => setDetailTopic(topic)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Занято
                          </span>
                          <span className="text-sm font-medium text-slate-700">{topic.title}</span>
                          {topic.direction && (
                            <Badge variant="outline" className="text-[11px] text-slate-500">
                              {topic.direction}
                            </Badge>
                          )}
                        </div>
                        {topic.potentialSupervisors && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                            <User className="h-3 w-3 text-slate-400" aria-hidden="true" />
                            {topic.potentialSupervisors}
                          </span>
                        )}
                      </button>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDetailTopic(topic)}
                        >
                          Подробнее
                        </Button>
                        <Button variant="secondary" size="sm" disabled>
                          Занято
                        </Button>
                      </div>
                    </div>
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
