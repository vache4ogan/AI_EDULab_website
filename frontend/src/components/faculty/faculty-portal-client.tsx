"use client";

import { useState } from "react";
import { Compass, FileText, GraduationCap, ListChecks } from "lucide-react";
import {
  DirectionsSection,
  FacultyTasksSection,
  GraduatesSection,
  PapersSection,
} from "@/components/faculty/faculty-workspace-tabs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FacultyDirection,
  FacultyTask,
  FacultyWorkspace,
  GraduateStudent,
  PlannedPaper,
} from "@/lib/types/portal";

interface FacultyPortalClientProps {
  initialWorkspace: FacultyWorkspace;
}

export function FacultyPortalClient({ initialWorkspace }: FacultyPortalClientProps) {
  const [papers, setPapers] = useState<PlannedPaper[]>(initialWorkspace.papers);
  const [graduates, setGraduates] = useState<GraduateStudent[]>(initialWorkspace.graduates);
  const [directions, setDirections] = useState<FacultyDirection[]>(initialWorkspace.directions);
  const [tasks, setTasks] = useState<FacultyTask[]>(initialWorkspace.tasks);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Раздел для преподавателей
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Внутренний раздел лаборатории: планируемые статьи, магистранты и аспиранты, научные
          направления и задачи для студентов.
        </p>
      </div>

      <Tabs defaultValue="papers" className="mt-6">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 p-1">
          <TabsTrigger value="papers">
            <FileText className="h-4 w-4" aria-hidden="true" />
            Планируемые статьи
            <span className="ml-1 font-mono text-xs text-slate-500">{papers.length}</span>
          </TabsTrigger>
          <TabsTrigger value="graduates">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            Магистранты и аспиранты
            <span className="ml-1 font-mono text-xs text-slate-500">{graduates.length}</span>
          </TabsTrigger>
          <TabsTrigger value="directions">
            <Compass className="h-4 w-4" aria-hidden="true" />
            Направления исследований
            <span className="ml-1 font-mono text-xs text-slate-500">{directions.length}</span>
          </TabsTrigger>
          <TabsTrigger value="tasks">
            <ListChecks className="h-4 w-4" aria-hidden="true" />
            Задачи
            <span className="ml-1 font-mono text-xs text-slate-500">{tasks.length}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="papers">
          <PapersSection items={papers} onChange={setPapers} />
        </TabsContent>

        <TabsContent value="graduates">
          <GraduatesSection items={graduates} onChange={setGraduates} />
        </TabsContent>

        <TabsContent value="directions">
          <DirectionsSection items={directions} onChange={setDirections} />
        </TabsContent>

        <TabsContent value="tasks">
          <FacultyTasksSection items={tasks} onChange={setTasks} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
