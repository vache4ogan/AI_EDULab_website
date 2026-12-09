import { Badge } from "@/components/ui/badge";
import {
  RESEARCH_CATEGORY_LABELS,
  RESEARCH_STATUS_LABELS,
  ResearchCategory,
  ResearchStatus,
} from "@/lib/types/domain";

const CATEGORY_VARIANTS: Record<
  ResearchCategory,
  "emerald" | "blue" | "indigo" | "amber" | "violet"
> = {
  research: "emerald",
  paper: "blue",
  thesis: "indigo",
  conference: "amber",
  student_task: "violet",
};

export function ResearchCategoryBadge({ category }: { category: ResearchCategory }) {
  return <Badge variant={CATEGORY_VARIANTS[category]}>{RESEARCH_CATEGORY_LABELS[category]}</Badge>;
}

export function ResearchStatusBadge({ status }: { status: ResearchStatus }) {
  const variant = status === "recruiting" ? "emerald" : status === "active" ? "blue" : "muted";
  return <Badge variant={variant}>{RESEARCH_STATUS_LABELS[status]}</Badge>;
}
