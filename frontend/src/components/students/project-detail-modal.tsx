"use client";

import { ArrowRight } from "lucide-react";
import {
  ResearchCategoryBadge,
  ResearchStatusBadge,
} from "@/components/research/category-badge";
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
  writeEnabled: boolean;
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
  writeEnabled,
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
            <DialogDescription className="pt-0.5 text-xs text-slate-500">
              {project.labName} · {project.researchDirection}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-3 space-y-5 text-sm">
            <div>
              <h3 className="text-xs font-medium text-slate-500">Описание</h3>
              <p className="mt-1.5 leading-relaxed text-slate-700 whitespace-pre-line">
                {project.description}
              </p>
            </div>

            <dl className="grid gap-x-6 gap-y-3 border-y border-slate-100 py-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Руководитель</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {project.supervisorName}
                  <span className="block text-xs font-normal text-slate-500">
                    {project.supervisorRole}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Сроки и аудитория</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {project.timeline}
                  <span className="block text-xs font-normal text-slate-500">
                    {TARGET_AUDIENCE_LABELS[project.targetAudience]}
                  </span>
                </dd>
              </div>
              {extraEntries.map(([key, value]) => (
                <div key={key}>
                  <dt className="text-xs text-slate-500">{CUSTOM_FIELD_LABELS[key] ?? key}</dt>
                  <dd className="mt-0.5 font-medium text-slate-800 break-words">{value}</dd>
                </div>
              ))}
            </dl>

            <div>
              <h3 className="text-xs font-medium text-slate-500">Что предстоит делать</h3>
              <p className="mt-1.5 leading-relaxed text-slate-700">{project.requiredHelp}</p>
            </div>

            <div>
              <h3 className="text-xs font-medium text-slate-500">Ожидаемый результат</h3>
              <p className="mt-1.5 leading-relaxed text-slate-700">{project.expectedOutcomes}</p>
            </div>

            <div>
              <h3 className="text-xs font-medium text-slate-500">Навыки и стек</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {project.requiredSkills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md bg-slate-100/90 px-2.5 py-1 text-xs text-slate-700"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <p className="text-xs text-slate-400">Опубликовано {formatRuDate(project.createdAt)}</p>
          </div>

          <DialogFooter className="border-t border-slate-100 pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Закрыть
            </Button>
            {!writeEnabled ? (
              <Button variant="secondary" disabled>
                Приём заявок отключён
              </Button>
            ) : project.isOpenForStudents ? (
              <Button
                onClick={() => {
                  onOpenChange(false);
                  requestAnimationFrame(() => onApply(project));
                }}
              >
                Подать заявку
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button variant="secondary" disabled>
                Набор закрыт
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
