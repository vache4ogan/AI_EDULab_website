"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Globe, RotateCcw, Search, Send } from "lucide-react";
import { ResearchCategoryBadge } from "@/components/research/category-badge";
import { ApplicationModal } from "@/components/students/application-modal";
import { ProjectDetailModal } from "@/components/students/project-detail-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { LABORATORIES } from "@/lib/data/seed";
import {
  ApplicationType,
  PublicResearchItem,
  RESEARCH_CATEGORY_LABELS,
  ResearchCategory,
  TargetAudience,
} from "@/lib/types/domain";

const VALID_LAB_IDS = new Set(LABORATORIES.map((lab) => lab.id));

interface StudentCatalogClientProps {
  initialProjects: PublicResearchItem[];
  writeEnabled: boolean;
  initialLabId?: string;
  initialProjectId?: string;
}

export function StudentCatalogClient({
  initialProjects,
  writeEnabled,
  initialLabId,
  initialProjectId,
}: StudentCatalogClientProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLab, setSelectedLab] = useState(() =>
    initialLabId && VALID_LAB_IDS.has(initialLabId) ? initialLabId : "all",
  );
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
    initialProjects.forEach((p) => {
      if (p.researchDirection) set.add(p.researchDirection);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ru"));
  }, [initialProjects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialProjects.filter((item) => {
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
  }, [
    initialProjects,
    searchQuery,
    selectedLab,
    selectedCategory,
    selectedDirection,
    selectedAudience,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedLab !== "all" ||
    selectedCategory !== "all" ||
    selectedDirection !== "all" ||
    selectedAudience !== "all";

  const syncUrl = (nextLab: string, nextProjectId: string | null) => {
    const params = new URLSearchParams();
    if (nextLab && nextLab !== "all") params.set("lab", nextLab);
    if (nextProjectId) params.set("project", nextProjectId);
    const qs = params.toString();
    router.replace(qs ? `/students?${qs}` : "/students", { scroll: false });
  };

  const handleLabChange = (lab: string) => {
    setSelectedLab(lab);
    syncUrl(lab, detailOpen ? (detailProject?.id ?? null) : null);
  };

  const handleOpenDetail = (project: PublicResearchItem) => {
    setDetailProject(project);
    setDetailOpen(true);
    syncUrl(selectedLab, project.id);
  };

  const handleDetailOpenChange = (open: boolean) => {
    setDetailOpen(open);
    if (!open) {
      syncUrl(selectedLab, null);
    }
  };

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedLab("all");
    setSelectedCategory("all");
    setSelectedDirection("all");
    setSelectedAudience("all");
    syncUrl("all", null);
  };

  const openProjectApplication = (project: PublicResearchItem) => {
    if (!writeEnabled) return;
    setAppMode("project");
    setAppProject(project);
    setAppModalOpen(true);
  };

  const openGeneralApplication = () => {
    if (!writeEnabled) return;
    setAppMode("general");
    setAppProject(null);
    setAppModalOpen(true);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Page Intro */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
            Каталог исследований и задач
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Выберите интересный проект или оставьте общую заявку на участие в научной работе.
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-1.5 sm:items-end shrink-0">
          <Button
            onClick={openGeneralApplication}
            disabled={!writeEnabled}
            className="w-full sm:w-auto"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Оставить заявку
          </Button>
          {!writeEnabled && (
            <p className="text-xs text-slate-500" role="status">
              Приём заявок сейчас отключён (режим чтения)
            </p>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <search className="mt-6">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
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
                placeholder="Поиск по названию, навыкам, темам..."
                className="pl-9"
                autoCorrect="off"
                spellCheck={false}
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="filter-lab" className="sr-only">
                Лаборатория
              </label>
              <Select
                id="filter-lab"
                value={selectedLab}
                onChange={(e) => handleLabChange(e.target.value)}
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
                Тип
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
                Направление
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
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedAudience((prev) => (prev === "external" ? "all" : "external"))
              }
              aria-pressed={selectedAudience === "external"}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                selectedAudience === "external"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              Открыто внешним вузам
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Сбросить
              </button>
            )}
          </div>

          <p className="text-xs text-slate-500" role="status" aria-live="polite">
            Показано: <span className="font-medium text-slate-900">{filteredProjects.length}</span>
          </p>
        </div>
      </search>

      {/* Results Grid */}
      {filteredProjects.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            По выбранным фильтрам проектов не найдено
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Сбросьте фильтры или отправьте общую заявку через кнопку выше.
          </p>
          <div className="mt-4">
            <Button variant="outline" size="sm" onClick={resetFilters}>
              Сбросить фильтры
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => (
            <article
              key={project.id}
              className="group relative flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 transition-all hover:border-emerald-300 hover:shadow-xs focus-within:ring-2 focus-within:ring-emerald-600/30"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <ResearchCategoryBadge category={project.category} />
                  {project.targetAudience !== "innopolis" && (
                    <span className="text-[11px] text-slate-400">Внешние вузы</span>
                  )}
                </div>

                <h2 className="text-base font-semibold leading-snug text-slate-900 group-hover:text-emerald-800 transition-colors line-clamp-2">
                  {project.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500">{project.labName}</p>

                <p className="mt-3 text-sm leading-relaxed text-slate-600 line-clamp-2">
                  {project.shortSummary}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {project.requiredSkills.slice(0, 3).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-slate-100/80 px-2 py-0.5 text-[11px] text-slate-600"
                    >
                      {skill}
                    </span>
                  ))}
                  {project.requiredSkills.length > 3 && (
                    <span className="text-[11px] text-slate-400">
                      +{project.requiredSkills.length - 3}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                <span className="truncate text-xs text-slate-500">{project.supervisorName}</span>
                <button
                  type="button"
                  onClick={() => handleOpenDetail(project)}
                  aria-label={`Подробнее о проекте «${project.title}»`}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-700 group-hover:text-emerald-800 cursor-pointer after:absolute after:inset-0 focus-visible:outline-none"
                >
                  Подробнее
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modals */}
      <ProjectDetailModal
        project={detailProject}
        open={detailOpen}
        writeEnabled={writeEnabled}
        onOpenChange={handleDetailOpenChange}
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
