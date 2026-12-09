import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowRight, GraduationCap, LockKeyhole } from "lucide-react";
import { ResearchCategoryBadge } from "@/components/research/category-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LABORATORIES } from "@/lib/data/seed";
import { getResearchRepository } from "@/lib/storage";

function pluralizeOpenTasks(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} открытое задание`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} открытых задания`;
  }
  return `${count} открытых заданий`;
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] bg-white" />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  await connection();
  const repo = getResearchRepository();
  const publicProjects = await repo.listPublicResearch();
  const openProjectsCount = publicProjects.filter((p) => p.isOpenForStudents).length;
  const featuredProjects = publicProjects.slice(0, 3);

  const labOpenCounts = new Map<string, number>();
  for (const project of publicProjects) {
    if (project.isOpenForStudents) {
      labOpenCounts.set(project.labId, (labOpenCounts.get(project.labId) ?? 0) + 1);
    }
  }

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-18 lg:px-8">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl sm:leading-[1.15]">
              Научный портал лабораторий Университета Иннополис
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Единая площадка для исследований, тем ВКР, научных статей и проектных задач.
              Преподаватели публикуют актуальные направления, а студенты находят команду и подают
              заявку на участие.
            </p>
          </div>

          {/* Two Primary Entry Cards */}
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <Card className="flex flex-col justify-between border-slate-200 transition-colors hover:border-emerald-300">
              <CardHeader className="pb-4">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle className="text-lg">Студентам</CardTitle>
                <CardDescription>
                  Открытый каталог исследований, тем ВКР и прикладных задач от лабораторий.
                  Доступно для студентов Иннополиса и внешних вузов.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild className="w-full sm:w-auto">
                  <Link href="/students">
                    Открыть каталог
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="flex flex-col justify-between border-slate-200 transition-colors hover:border-slate-300">
              <CardHeader className="pb-4">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-800 border border-slate-200">
                  <LockKeyhole className="h-5 w-5" aria-hidden="true" />
                </div>
                <CardTitle className="text-lg">Преподавателям</CardTitle>
                <CardDescription>
                  Размещение исследований, планируемых статей, тем ВКР, конференций и задач,
                  требующих участия студентов.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild variant="secondary" className="w-full sm:w-auto">
                  <Link href="/faculty">
                    Перейти в кабинет
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Minimalist Metrics Strip */}
          <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-3 border-t border-slate-100 pt-6 text-sm text-slate-500">
            <div>
              <span className="font-mono font-semibold text-slate-900">{openProjectsCount}</span>{" "}
              открытых проектов
            </div>
            <div>
              <span className="font-mono font-semibold text-slate-900">{LABORATORIES.length}</span>{" "}
              лабораторий
            </div>
            <div>Бакалавриат, магистратура и PhD</div>
          </div>
        </div>
      </section>

      {/* Featured Projects */}
      <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Актуальные исследования
          </h2>
          <Link
            href="/students"
            className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 hover:text-emerald-800"
          >
            Все проекты
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-3">
          {featuredProjects.map((project) => (
            <Link
              key={project.id}
              href={`/students?project=${encodeURIComponent(project.id)}`}
              className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 transition-all hover:border-emerald-300 hover:shadow-xs"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <ResearchCategoryBadge category={project.category} />
                </div>
                <h3 className="text-base font-semibold leading-snug text-slate-900 group-hover:text-emerald-800 transition-colors line-clamp-2">
                  {project.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500">{project.labName}</p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 line-clamp-2">
                  {project.shortSummary}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-medium text-emerald-700">
                <span>Подробнее</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Laboratories */}
      <section className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Лаборатории
          </h2>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {LABORATORIES.map((lab) => {
              const openCount = labOpenCounts.get(lab.id) ?? 0;
              return (
                <Link
                  key={lab.id}
                  href={`/students?lab=${encodeURIComponent(lab.id)}`}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/40 p-5 transition-all hover:border-emerald-300 hover:bg-white hover:shadow-xs"
                >
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 group-hover:text-emerald-800 transition-colors">
                      {lab.name}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{lab.focusArea}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3">
                    <Badge variant={openCount > 0 ? "emerald" : "muted"}>
                      {openCount > 0 ? pluralizeOpenTasks(openCount) : "Нет открытых заданий"}
                    </Badge>
                    <ArrowRight
                      className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-700"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
