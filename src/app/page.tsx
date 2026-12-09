import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  Layers,
  LockKeyhole,
  Users,
} from "lucide-react";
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
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Научно-исследовательский портал лабораторий Университета Иннополис
            </h1>

            <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
              Единая академическая платформа, объединяющая научные лаборатории, преподавателей и
              студентов. Находите актуальные исследования, темы магистерских и PhD-работ,
              публикационные треки и прикладные научные задачи — или приглашайте студентов в свою
              исследовательскую группу.
            </p>
          </div>

          {/* Two Primary Navigation Pathways */}
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <Card className="group relative flex flex-col justify-between border-slate-200 transition-all hover:border-emerald-300 hover:shadow-md">
              <CardHeader className="pb-4">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                  <GraduationCap className="h-5.5 w-5.5" aria-hidden="true" />
                </div>
                <CardTitle className="text-xl">Студентам и молодым исследователям</CardTitle>
                <CardDescription className="text-sm">
                  Публичный каталог открытых исследований, статей, тем ВКР и прикладных задач от
                  лабораторий. Для студентов Университета Иннополис и внешних вузов.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <ul className="space-y-2 text-sm text-slate-600">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                    Поиск и фильтрация по лабораториям и направлениям
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                    Отклик на конкретный проект или общая научная заявка
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                    Отдельный трек для тех, кто уже ведёт своё исследование
                  </li>
                </ul>
                <div>
                  <Button asChild size="lg" className="w-full sm:w-auto">
                    <Link href="/students">
                      Перейти к каталогу исследований
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="group relative flex flex-col justify-between border-slate-200 transition-all hover:border-slate-300 hover:shadow-md">
              <CardHeader className="pb-4">
                <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-800 border border-slate-200">
                  <LockKeyhole className="h-5.5 w-5.5" aria-hidden="true" />
                </div>
                <CardTitle className="text-xl">Преподавателям и лабораториям</CardTitle>
                <CardDescription className="text-sm">
                  Защищённый раздел для публикации научной повестки лабораторий, планируемых статей,
                  тем ВКР, конференций и задач, где требуется помощь студентов.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <ul className="space-y-2 text-sm text-slate-600">
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                    Гибкое управление публичностью и набором студентов
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                    Автоматическая привязка заявок к проекту и руководителю
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                    Централизованный учёт в Google Sheets (готовность к SSO)
                  </li>
                </ul>
                <div>
                  <Button asChild variant="secondary" size="lg" className="w-full sm:w-auto">
                    <Link href="/faculty">
                      Войти в раздел преподавателей
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Platform Stats */}
          <div className="mt-12 grid grid-cols-2 gap-4 border-t border-slate-200/80 pt-8 sm:grid-cols-4">
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900">
                {publicProjects.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">Публичных научных записей</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-emerald-700">
                {openProjectsCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">Открыто для участия студентов</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900">
                {LABORATORIES.length}
              </p>
              <p className="mt-1 text-xs text-slate-500">Участвующих лабораторий</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-slate-900">MSc · PhD · BSc</p>
              <p className="mt-1 text-xs text-slate-500">Иннополис и внешние вузы</p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Projects Preview */}
      <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              Актуальные исследования и задачи
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Несколько открытых направлений из публичного каталога лабораторий
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/students">
              Смотреть все проекты
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {featuredProjects.map((project) => (
            <Card
              key={project.id}
              className="flex flex-col justify-between transition-colors hover:border-slate-300"
            >
              <CardHeader className="pb-3">
                <div className="mb-2.5 flex flex-wrap items-center gap-2">
                  <ResearchCategoryBadge category={project.category} />
                  <span className="font-mono text-[11px] text-slate-400">{project.id}</span>
                </div>
                <CardTitle className="text-base leading-snug">{project.title}</CardTitle>
                <p className="text-xs font-medium text-emerald-800">{project.labName}</p>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                  {project.shortSummary}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {project.requiredSkills.slice(0, 3).map((skill) => (
                    <Badge key={skill} variant="muted" className="font-normal">
                      {skill}
                    </Badge>
                  ))}
                </div>
                <div className="pt-1">
                  <Link
                    href={`/students?project=${encodeURIComponent(project.id)}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700 hover:text-emerald-800"
                  >
                    Подробнее и отклик
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Laboratories Section */}
      <section className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Лаборатории</h2>
              <p className="mt-1 text-sm text-slate-600">
                Выберите лабораторию, чтобы перейти к её открытым заданиям и исследованиям
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              Университет Иннополис
            </span>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {LABORATORIES.map((lab) => {
              const openCount = labOpenCounts.get(lab.id) ?? 0;
              return (
                <Link
                  key={lab.id}
                  href={`/students?lab=${encodeURIComponent(lab.id)}`}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/50 p-5 transition-all hover:border-emerald-300 hover:bg-white hover:shadow-xs"
                >
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 group-hover:text-emerald-800 transition-colors">
                      {lab.name}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{lab.focusArea}</p>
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

            <div className="flex flex-col justify-between rounded-xl border border-dashed border-slate-300 bg-white p-5">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <Layers className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  Подключение новых лабораторий
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-500">
                  Любая научная лаборатория Университета Иннополис может публиковать свои
                  исследования и задачи через раздел преподавателей.
                </p>
              </div>
              <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs font-medium text-emerald-700">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Открытая экосистема</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
