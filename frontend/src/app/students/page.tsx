import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import StudentsLoading from "@/app/students/loading";
import { StudentHubClient } from "@/components/students/student-hub-client";
import { fetchStudentTasks, fetchStudentTopics } from "@/lib/api/backend-client";

export const metadata: Metadata = {
  title: "Студентам — Делать и Исследовать",
  description:
    "Задачи бэклога и преподавателей («Делать») и исследовательские темы лаборатории («Исследовать») Университета Иннополис.",
};

export default function StudentsPage({ searchParams }: PageProps<"/students">) {
  return (
    <Suspense fallback={<StudentsLoading />}>
      <StudentsHubContent searchParams={searchParams} />
    </Suspense>
  );
}

async function StudentsHubContent({ searchParams }: Pick<PageProps<"/students">, "searchParams">) {
  const { lab, project } = await searchParams;
  const catalogParams = new URLSearchParams();
  if (typeof lab === "string" && lab) catalogParams.set("lab", lab);
  if (typeof project === "string" && project) catalogParams.set("project", project);
  if (catalogParams.size) redirect(`/students/catalog?${catalogParams}`);

  const [tasks, topics] = await Promise.all([
    fetchStudentTasks(),
    fetchStudentTopics(),
  ]);

  return <StudentHubClient initialTasks={tasks} initialTopics={topics} />;
}
