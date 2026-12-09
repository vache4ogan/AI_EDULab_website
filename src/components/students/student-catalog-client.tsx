"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Filter,
  Globe,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  ResearchCategoryBadge,
  ResearchStatusBadge,
} from "@/components/research/category-badge";
import { ApplicationModal } from "@/components/students/application-modal";
import { ProjectDetailModal } from "@/components/students/project-detail-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { LABORATORIES } from "@/lib/data/seed";
import {
  ApplicationType,
  PublicResearchItem,
  RESEARCH_CATEGORY_LABELS,
  ResearchCategory,
  TARGET_AUDIENCE_LABELS,
  TargetAudience,
} from "@/lib/types/domain";

interface StudentCatalogClientProps {
  initialProjects: PublicResearchItem[];
  initialLabId?: string;
  initialProjectId?: string;
}

export function StudentCatalogClient({
  initialProjects,
  initialLabId = "all",
  initialProjectId,
}: StudentCatalogClientProps) {
  const [projects] = useState<PublicResearchItem[]>(initialProjects);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLab, setSelectedLab] = useState(initialLabId || "all");
  const [selectedCategory, setSelectedCategory] = useState<ResearchCategory | "all">("all");
  const [selectedDirection, setSelectedDirection] = useState("all");
  const [selectedAudience, setSelectedAudience] = useState<TargetAudience | "all">("all");

  const [detailProject, setDetailProject] = useState<PublicResearchItem | null>(() =>
    initialProjectId ? (initialProjects.find((p) => p.id === initialProjectId) ?? null) : null,
  );
  const [detailOpen, setDetailOpen] = useState<boolean>(() =>
    Boolean(initialProjectId && initialProjects.some((p) => p.id === initialProjectId)),
  );

  const [appModalOpen, setAppModalOpen] = useState(false);
  const [appMode, setAppMode] = useState<ApplicationType>("project");
  const [appProject, setAppProject] = useState<PublicResearchItem | null>(null);

  const directions = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => {
      if (p.researchDirection) set.add(p.researchDirection);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ru"));
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((item) => {
      if (selectedLab !== "all" && item.labId !== selectedLab) return false;
      if (selectedCategory !== "all" && item.category !== selectedCategory) return false;
      if (selectedDirection !== "all" && item.researchDirection !== selectedDirection) return false;
      if (selectedAudience === "external" && item.targetAudience === "innopolis") return false;
      if (selectedAudience === "innopolis" && item.targetAudience === "external") return false;

      if (q) {
        const haystack = [
          item.id,
          item.title,
          item.shortSummary,
          item.description,
          item.labName,
          item.researchDirection,
          item.supervisorName,
          item.requiredHelp,
          item.requiredSkills.join(" "),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [projects, searchQuery, selectedLab, selectedCategory, selectedDirection, selectedAudience]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedLab !== "all" ||
    selectedCategory !== "all" ||
    selectedDirection !== "all" ||
    selectedAudience !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedLab("all");
    setSelectedCategory("all");
    setSelectedDirection("all");
    setSelectedAudience("all");
  };

  const openProjectApplication = (project: PublicResearchItem) => {
    setAppMode("project");
    setAppProject(project);
    setAppModalOpen(true);
  };

  const openGeneralApplication = () => {
    setAppMode("general");
    setAppProject(null);
    setAppModalOpen(true);
  };

  const openOngoingResearchApplication = () => {
    setAppMode("ongoing_research");
    setAppProject(null);
    setAppModalOpen(true);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Page Intro */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Публичный каталог исследований · Иннополис и внешние вузы
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Исследования и научные задачи для студентов
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
          Выбирайте открытые исследования, темы ВКР, научные статьи и прикладные задачи лабораторий
          Университета Иннополис или оставьте заявку по своему научному профилю.
        </p>
      </div>

      {/* Two Student Scenarios */}
      <div className="mt-7 grid gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Compass className="h-4.5 w-4.5 text-emerald-700" aria-hidden="true" />
              Только хотите присоединиться к науке?
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Изучите каталог ниже и откликнитесь на конкретную задачу. Если не нашли точного
              совпадения, отправьте общую заявку — мы поможем подобрать лабораторию.
            </p>
          </div>
          <div className="mt-4">
            <Button variant="default" size="sm" onClick={openGeneralApplication}>
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Оставить общую заявку
            </Button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <BookOpen className="h-4.5 w-4.5 text-slate-700" aria-hidden="true" />
              Уже работаете над исследованием?
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Ведёте собственную тему, ВКР или статью и ищете научную группу, соавторов,
              вычислительные ресурсы или публикационный трек в лабораториях Иннополиса?
            </p>
          </div>
          <div className="mt-4">
            <Button variant="outline" size="sm" onClick={openOngoingResearchApplication}>
              Рассказать о своём исследовании
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <search className="mt-8 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
        <div className="flex items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            Поиск и фильтрация каталога
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Сбросить фильтры
            </button>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <label htmlFor="catalog-search" className="sr-only">
              Поиск по ключевым словам
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <Input
              id="catalog-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ключевые слова, навыки, LLM, ROS..."
              className="pl-9"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-lab" className="sr-only">
              Фильтр по лаборатории
            </label>
            <Select
              id="filter-lab"
              value={selectedLab}
              onChange={(e) => setSelectedLab(e.target.value)}
            >
              <option value="all">Все лаборатории</option>
              {LABORATORIES.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  {lab.shortName}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="filter-category" className="sr-only">
              Фильтр по типу активности
            </label>
            <Select
              id="filter-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as ResearchCategory | "all")}
            >
              <option value="all">Все типы</option>
              {(Object.keys(RESEARCH_CATEGORY_LABELS) as ResearchCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {RESEARCH_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </Select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="filter-direction" className="sr-only">
              Фильтр по направлению
            </label>
            <Select
              id="filter-direction"
              value={selectedDirection}
              onChange={(e) => setSelectedDirection(e.target.value)}
            >
              <option value="all">Все направления</option>
              {directions.map((dir) => (
                <option key={dir} value={dir}>
                  {dir}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedAudience((prev) => (prev === "external" ? "all" : "external"))
              }
              aria-pressed={selectedAudience === "external"}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                selectedAudience === "external"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              Доступно внешним университетам
            </button>
          </div>

          <p className="text-xs text-slate-500" role="status" aria-live="polite">
            Найдено записей: <span className="font-semibold text-slate-900">{filteredProjects.length}</span> из{" "}
            {projects.length}
          </p>
        </div>
      </search>

      {/* Results Grid */}
      {filteredProjects.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <p className="text-base font-semibold text-slate-900">
            По заданным фильтрам ничего не найдено
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            Попробуйте изменить запрос, сбросить фильтры или отправьте общую научную заявку.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button variant="outline" onClick={resetFilters}>
              Сбросить фильтры
            </Button>
            <Button onClick={openGeneralApplication}>Оставить общую заявку</Button>
          </div>
        </div>
      ) : (
        <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => (
            <Card
              key={project.id}
              className="flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-sm"
            >
              <CardHeader className="pb-3">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ResearchCategoryBadge category={project.category} />
                    <ResearchStatusBadge status={project.status} />
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">{project.id}</span>
                </div>

                <CardTitle className="text-base leading-snug">{project.title}</CardTitle>
                <p className="text-xs font-medium text-emerald-800">{project.labName}</p>
              </CardHeader>

              <CardContent className="flex flex-1 flex-col justify-between gap-4">
                <div className="space-y-3">
                  <p className="text-sm leading-relaxed text-slate-600 line-clamp-3">
                    {project.shortSummary}
                  </p>

                  <div className="space-y-1 text-xs text-slate-500">
                    <p className="flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">{project.supervisorName}</span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {TARGET_AUDIENCE_LABELS[project.targetAudience]}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {project.requiredSkills.slice(0, 4).map((skill) => (
                      <Badge key={skill} variant="muted" className="font-normal">
                        {skill}
                      </Badge>
                    ))}
                    {project.requiredSkills.length > 4 && (
                      <Badge variant="muted" className="font-normal">
                        +{project.requiredSkills.length - 4}
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-slate-100 pt-3.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setDetailProject(project);
                      setDetailOpen(true);
                    }}
                  >
                    Подробнее
                  </Button>
                  {project.isOpenForStudents ? (
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => openProjectApplication(project)}
                    >
                      Откликнуться
                    </Button>
                  ) : (
                    <Button variant="ghost" size="sm" className="flex-1" disabled>
                      Набор закрыт
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modals */}
      <ProjectDetailModal
        project={detailProject}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onApply={openProjectApplication}
      />

      <ApplicationModal
        open={appModalOpen}
        onOpenChange={setAppModalOpen}
        mode={appMode}
        project={appProject}
      />
    </div>
  );
}
