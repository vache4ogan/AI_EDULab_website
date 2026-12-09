"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Hammer,
  Lock,
  Search,
  Sparkles,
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

function filterTaskList(
  items: PublicStudentTask[],
  search: string,
  contour: string,
): PublicStudentTask[] {
  const q = search.trim().toLowerCase();
  return items.filter((item) => {
    if (contour !== "all" && item.contour !== contour) return false;
    if (!q) return true;
    return [
      item.externalId ?? "",
      item.title,
      item.description,
      item.expectedResult,
      item.contour,
      item.targetAudience,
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
): PublicStudentTopic[] {
  const q = search.trim().toLowerCase();
  return items.filter((item) => {
    if (direction !== "all" && item.direction !== direction) return false;
    if (!q) return true;
    return [
      item.externalId ?? "",
      item.title,
      item.direction,
      item.potentialSupervisors,
      item.relatedTasks,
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

export function StudentHubClient({
  initialTasks,
  initialTopics,
}: StudentHubClientProps) {
  const router = useRouter();
  const [tasksData, setTasksData] = useState<StudentTasksResponse>(initialTasks);
  const [topicsData, setTopicsData] = useState<StudentTopicsResponse>(initialTopics);

  const [taskSearch, setTaskSearch] = useState("");
  const [taskContour, setTaskContour] = useState("all");
  const [topicSearch, setTopicSearch] = useState("");
  const [topicDirection, setTopicDirection] = useState("all");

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

  const directions = useMemo(() => {
    const s = new Set<string>();
    [...topicsData.free, ...topicsData.taken].forEach((t) => {
      if (t.direction) s.add(t.direction);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b, "ru"));
  }, [topicsData]);

  const freeTasks = useMemo(
    () => filterTaskList(tasksData.free, taskSearch, taskContour),
    [tasksData.free, taskSearch, taskContour],
  );
  const takenTasks = useMemo(
    () => filterTaskList(tasksData.taken, taskSearch, taskContour),
    [tasksData.taken, taskSearch, taskContour],
  );
  const freeTopics = useMemo(
    () => filterTopicList(topicsData.free, topicSearch, topicDirection),
    [topicsData.free, topicSearch, topicDirection],
  );
  const takenTopics = useMemo(
    () => filterTopicList(topicsData.taken, topicSearch, topicDirection),
    [topicsData.taken, topicSearch, topicDirection],
  );

  const openClaim = (kind: "task" | "topic", id: string, title: string) => {
    setDetailTask(null);
    setDetailTopic(null);
    setClaimState({ open: true, kind, id, title });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
          Раздел для студентов
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Выберите свободную задачу во вкладке «Делать» или исследовательскую тему во вкладке
          «Исследовать». После закрепления запись переносится в список занятых.
        </p>
      </div>

      <Tabs defaultValue="do" className="mt-6">
        <TabsList className="w-full justify-start sm:w-auto">
          <TabsTrigger value="do">
            <Hammer className="h-4 w-4" aria-hidden="true" />
            Делать
            <span className="ml-1.5 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-800">
              {tasksData.free.length}
            </span>
          </TabsTrigger>
          <TabsTrigger value="research">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Исследовать
            <span className="ml-1.5 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-800">
              {topicsData.free.length}
            </span>
          </TabsTrigger>
        </TabsList>

        {/* ================= Вкладка «Делать» ================= */}
        <TabsContent value="do" className="mt-5 space-y-8">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="relative sm:col-span-8">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  type="search"
                  value={taskSearch}
                  onChange={(e) => setTaskSearch(e.target.value)}
                  placeholder="Поиск задач по названию, описанию, ID..."
                  className="pl-9"
                />
              </div>
              <div className="sm:col-span-4">
                <Select
                  value={taskContour}
                  onChange={(e) => setTaskContour(e.target.value)}
                >
                  <option value="all">Все контуры</option>
                  {contours.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          {/* Свободные задачи (сверху) */}
          <section aria-labelledby="free-tasks-heading">
            <div className="flex items-center justify-between">
              <h2 id="free-tasks-heading" className="text-lg font-semibold text-slate-900">
                Свободные задачи ({freeTasks.length})
              </h2>
            </div>

            {freeTasks.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
                Свободных задач по выбранным фильтрам нет.
              </div>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {freeTasks.map((task) => (
                  <article
                    key={task.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-all hover:border-emerald-300 hover:shadow-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {task.source === "faculty" && (
                            <Badge variant="blue">От преподавателя</Badge>
                          )}
                          {task.contour && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                              {task.contour}
                            </span>
                          )}
                        </div>
                        {task.externalId && (
                          <span className="font-mono text-[11px] text-slate-400">
                            {task.externalId}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 text-base font-semibold leading-snug text-slate-900">
                        {task.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600 line-clamp-3">
                        {task.description}
                      </p>
                      {task.expectedResult && (
                        <p className="mt-2.5 text-xs text-slate-500 line-clamp-2">
                          <span className="font-medium text-slate-700">Результат:</span>{" "}
                          {task.expectedResult}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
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
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Занятые задачи (отдельный список ниже) */}
          <section aria-labelledby="taken-tasks-heading" className="border-t border-slate-200 pt-6">
            <h2 id="taken-tasks-heading" className="text-base font-semibold text-slate-700">
              Занятые задачи ({takenTasks.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Эти задачи уже взяты в работу. Их можно посмотреть, но повторное присоединение закрыто.
            </p>

            {takenTasks.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">Пока нет занятых задач.</p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {takenTasks.map((task) => (
                  <article
                    key={task.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Занято
                        </span>
                        {task.externalId && (
                          <span className="font-mono text-[11px] text-slate-400">
                            {task.externalId}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-3 text-base font-semibold leading-snug text-slate-700">
                        {task.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-500 line-clamp-2">
                        {task.description}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-3.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDetailTask(task)}
                      >
                        Подробнее
                      </Button>
                      <Button variant="secondary" size="sm" disabled>
                        Уже занято
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </TabsContent>

        {/* ================= Вкладка «Исследовать» ================= */}
        <TabsContent value="research" className="mt-5 space-y-8">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="relative sm:col-span-8">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <Input
                  type="search"
                  value={topicSearch}
                  onChange={(e) => setTopicSearch(e.target.value)}
                  placeholder="Поиск тем по названию, направлению, коду специальности..."
                  className="pl-9"
                />
              </div>
              <div className="sm:col-span-4">
                <Select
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
            </div>
          </div>

          {/* Свободные темы (сверху) */}
          <section aria-labelledby="free-topics-heading">
            <h2 id="free-topics-heading" className="text-lg font-semibold text-slate-900">
              Свободные исследовательские темы ({freeTopics.length})
            </h2>

            {freeTopics.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
                Свободных исследовательских тем по выбранным фильтрам нет.
              </div>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {freeTopics.map((topic) => (
                  <article
                    key={topic.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-all hover:border-emerald-300 hover:shadow-xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="emerald">{topic.direction || "Исследование"}</Badge>
                          {topic.specialtyCode && (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                              {topic.specialtyCode}
                            </span>
                          )}
                        </div>
                        {topic.externalId && (
                          <span className="font-mono text-[11px] text-slate-400">
                            {topic.externalId}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 text-base font-semibold leading-snug text-slate-900">
                        {topic.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-600 line-clamp-3">
                        {topic.description}
                      </p>

                      {topic.potentialSupervisors && (
                        <p className="mt-3 text-xs text-slate-500">
                          <span className="font-medium text-slate-700">Руководители:</span>{" "}
                          {topic.potentialSupervisors}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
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
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Занятые темы (отдельный список ниже) */}
          <section aria-labelledby="taken-topics-heading" className="border-t border-slate-200 pt-6">
            <h2 id="taken-topics-heading" className="text-base font-semibold text-slate-700">
              Занятые темы ({takenTopics.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Темы уже закреплены за студентами. Доступны для просмотра, повторное присоединение закрыто.
            </p>

            {takenTopics.length === 0 ? (
              <p className="mt-3 text-xs text-slate-400">Пока нет занятых тем.</p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {takenTopics.map((topic) => (
                  <article
                    key={topic.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          Занято
                        </span>
                        <span className="text-xs text-slate-500">{topic.direction}</span>
                      </div>
                      <h3 className="mt-3 text-base font-semibold leading-snug text-slate-700">
                        {topic.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-slate-500 line-clamp-2">
                        {topic.description}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-3.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDetailTopic(topic)}
                      >
                        Подробнее
                      </Button>
                      <Button variant="secondary" size="sm" disabled>
                        Уже занято
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </TabsContent>
      </Tabs>

      {/* Модалка подробностей задачи */}
      <Dialog open={Boolean(detailTask)} onOpenChange={(o) => !o && setDetailTask(null)}>
        {detailTask && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {detailTask.source === "faculty" && (
                  <Badge variant="blue">От преподавателя</Badge>
                )}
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
                {detailTask.externalId && (
                  <span className="font-mono text-xs text-slate-400">{detailTask.externalId}</span>
                )}
              </div>
              <DialogTitle>{detailTask.title}</DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                {[detailTask.contour, detailTask.targetAudience, detailTask.timeline]
                  .filter(Boolean)
                  .join(" · ")}
              </DialogDescription>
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
              <dl className="grid gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
                {detailTask.complexity && (
                  <div>
                    <dt className="text-slate-500">Сложность</dt>
                    <dd className="font-medium text-slate-900">{detailTask.complexity}</dd>
                  </div>
                )}
                {detailTask.supervisorName && (
                  <div>
                    <dt className="text-slate-500">Куратор / преподаватель</dt>
                    <dd className="font-medium text-slate-900">{detailTask.supervisorName}</dd>
                  </div>
                )}
                {detailTask.takenAt && (
                  <div>
                    <dt className="text-slate-500">Взята в работу</dt>
                    <dd className="font-medium text-slate-900">{formatRuDate(detailTask.takenAt)}</dd>
                  </div>
                )}
              </dl>
            </div>

            <DialogFooter className="border-t border-slate-100 pt-4">
              <Button variant="outline" onClick={() => setDetailTask(null)}>
                Закрыть
              </Button>
              {detailTask.status === "free" ? (
                <Button onClick={() => openClaim("task", detailTask.id, detailTask.title)}>
                  Забрать!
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
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                    Специальность {detailTopic.specialtyCode}
                  </span>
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
            </DialogHeader>

            <div className="mt-3 space-y-4 text-sm">
              <div>
                <h4 className="text-xs font-medium text-slate-500">Описание темы</h4>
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
              <dl className="grid gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
                {detailTopic.potentialSupervisors && (
                  <div>
                    <dt className="text-slate-500">Потенциальные научные руководители</dt>
                    <dd className="font-medium text-slate-900">
                      {detailTopic.potentialSupervisors}
                    </dd>
                  </div>
                )}
                {detailTopic.relatedTasks && (
                  <div>
                    <dt className="text-slate-500">Связанные задачи</dt>
                    <dd className="font-medium text-slate-900">{detailTopic.relatedTasks}</dd>
                  </div>
                )}
                {detailTopic.takenAt && (
                  <div>
                    <dt className="text-slate-500">Взята в работу</dt>
                    <dd className="font-medium text-slate-900">
                      {formatRuDate(detailTopic.takenAt)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            <DialogFooter className="border-t border-slate-100 pt-4">
              <Button variant="outline" onClick={() => setDetailTopic(null)}>
                Закрыть
              </Button>
              {detailTopic.status === "free" ? (
                <Button onClick={() => openClaim("topic", detailTopic.id, detailTopic.title)}>
                  Забрать!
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
