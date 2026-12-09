"use client";

import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Target,
  UserCheck,
  Users,
} from "lucide-react";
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
import { PublicResearchItem, TARGET_AUDIENCE_LABELS } from "@/lib/types/domain";
import { formatRuDate } from "@/lib/utils";

interface ProjectDetailModalProps {
  project: PublicResearchItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (project: PublicResearchItem) => void;
}

const CUSTOM_FIELD_LABELS: Record<string, string> = {
  targetVenue: "Целевая площадка",
  degreeLevel: "Уровень ВКР",
  fundingSource: "Финансирование",
  externalMaterialsUrl: "Материалы",
};

export function ProjectDetailModal({
  project,
  open,
  onOpenChange,
  onApply,
}: ProjectDetailModalProps) {
  const extraEntries = project
    ? Object.entries(project.customFields ?? {}).filter(([, value]) => Boolean(value?.trim()))
    : [];

  return (
    <Dialog open={open && Boolean(project)} onOpenChange={onOpenChange}>
      {project && (
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <ResearchCategoryBadge category={project.category} />
              <ResearchStatusBadge status={project.status} />
            </div>
            <DialogTitle className="leading-snug">{project.title}</DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                {project.labName}
              </span>
              <span>Направление: {project.researchDirection}</span>
            </DialogDescription>
          </DialogHeader>

          <div className="mt-3 space-y-5 text-sm">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Описание исследования
              </h3>
              <p className="mt-1.5 leading-relaxed text-slate-700 whitespace-pre-line">
                {project.description}
              </p>
            </div>

            <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Руководитель
                </p>
                <p className="mt-1 font-medium text-slate-900">{project.supervisorName}</p>
                <p className="text-xs text-slate-600">{project.supervisorRole}</p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  Сроки и аудитория
                </p>
                <p className="mt-1 font-medium text-slate-900">{project.timeline}</p>
                <p className="flex items-center gap-1 text-xs text-slate-600">
                  <Users className="h-3 w-3" aria-hidden="true" />
                  {TARGET_AUDIENCE_LABELS[project.targetAudience]}
                </p>
              </div>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                Какая помощь требуется от студентов
              </h3>
              <p className="mt-1.5 leading-relaxed text-slate-700">{project.requiredHelp}</p>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Target className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                Ожидаемые результаты
              </h3>
              <p className="mt-1.5 leading-relaxed text-slate-700">{project.expectedOutcomes}</p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Желаемые навыки и стек
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {project.requiredSkills.map((skill) => (
                  <Badge key={skill} variant="outline" className="font-normal">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>

            {extraEntries.length > 0 && (
              <div className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Дополнительные сведения
                </h3>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                  {extraEntries.map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-xs text-slate-500">{CUSTOM_FIELD_LABELS[key] ?? key}</dt>
                      <dd className="text-sm font-medium text-slate-800 break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <p className="text-xs text-slate-400">Опубликовано: {formatRuDate(project.createdAt)}</p>
          </div>

          <DialogFooter className="border-t border-slate-200 pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Закрыть
            </Button>
            {project.isOpenForStudents ? (
              <Button
                onClick={() => {
                  onOpenChange(false);
                  requestAnimationFrame(() => onApply(project));
                }}
              >
                Подать заявку на этот проект
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button variant="secondary" disabled>
                Набор студентов временно закрыт
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
