"use client";

import { Compass, FileText, GraduationCap, ListChecks } from "lucide-react";
import {
  DirectionsForm,
  FacultyTaskForm,
  GraduatesForm,
  PapersForm,
} from "@/components/faculty/faculty-workspace-tabs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const facultySections = [
  { id: "papers", title: "Статьи", icon: FileText, Form: PapersForm },
  { id: "graduates", title: "Магистранты и аспиранты", icon: GraduationCap, Form: GraduatesForm },
  { id: "directions", title: "Направления исследований", icon: Compass, Form: DirectionsForm },
  { id: "tasks", title: "Задачи", icon: ListChecks, Form: FacultyTaskForm },
];

export function FacultyPortalClient() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-12 pt-8 sm:px-6 sm:pb-16 sm:pt-12 lg:px-8">
      <header className="rounded-3xl border border-[#e2dcec] bg-[#f0edf7] px-5 py-6 sm:px-8 sm:py-8">
        <h1 className="text-3xl font-semibold tracking-[-0.045em] text-slate-950 sm:text-5xl">
          Преподавателям
        </h1>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-slate-700 sm:text-base">
          Подайте сведения о научной работе или предложите задачу студентам.
        </p>
      </header>

      <Tabs defaultValue="papers" className="mt-5 sm:mt-7">
        <TabsList
          aria-label="Формы для преподавателей"
          className="grid h-auto w-full grid-cols-2 items-stretch gap-2 border-0 bg-transparent p-0 md:grid-cols-4"
        >
          {facultySections.map(({ id, title, icon: Icon }) => (
            <TabsTrigger
              key={id}
              value={id}
              className="group min-h-24 min-w-0 flex-col items-start justify-start gap-2 whitespace-normal rounded-2xl border border-slate-200 bg-white px-3 py-3 text-left leading-snug hover:border-violet-300 data-[state=active]:border-[#a994c5] data-[state=active]:bg-[#ece4f6] data-[state=active]:text-[#45335f] sm:min-h-19 sm:flex-row sm:items-center sm:gap-3 sm:px-4"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#eae3f4] text-[#594473] group-data-[state=active]:bg-[#594473] group-data-[state=active]:text-white">
                <Icon className="size-4.5" aria-hidden="true" />
              </span>
              <span>{title}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {facultySections.map(({ id, Form }) => (
          <TabsContent key={id} value={id} className="mt-4 sm:mt-6">
            <Form />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
