"use client";

import { Compass, FileText, GraduationCap, ListChecks } from "lucide-react";
import {
  DirectionsForm,
  FacultyTaskForm,
  GraduatesForm,
  PapersForm,
} from "@/components/faculty/faculty-workspace-tabs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function FacultyPortalClient() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Преподавателям
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Выберите нужную вкладку, заполните поля и нажмите «Отправить».
        </p>
      </div>

      <Tabs defaultValue="papers" className="mt-6">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 p-1">
          <TabsTrigger value="papers">
            <FileText className="h-4 w-4" aria-hidden="true" />
            Статьи
          </TabsTrigger>
          <TabsTrigger value="graduates">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            Магистранты и аспиранты
          </TabsTrigger>
          <TabsTrigger value="directions">
            <Compass className="h-4 w-4" aria-hidden="true" />
            Направления
          </TabsTrigger>
          <TabsTrigger value="tasks">
            <ListChecks className="h-4 w-4" aria-hidden="true" />
            Задачи
          </TabsTrigger>
        </TabsList>

        <TabsContent value="papers">
          <PapersForm />
        </TabsContent>

        <TabsContent value="graduates">
          <GraduatesForm />
        </TabsContent>

        <TabsContent value="directions">
          <DirectionsForm />
        </TabsContent>

        <TabsContent value="tasks">
          <FacultyTaskForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}
