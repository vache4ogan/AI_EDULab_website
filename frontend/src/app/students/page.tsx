import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import StudentsLoading from "@/app/students/loading";
import { StudentHubClient } from "@/components/students/student-hub-client";
import { fetchStudentTasks, fetchStudentTopics } from "@/lib/api/backend-client";

export const metadata: Metadata = {
  title: "Студентам — Делать и Исследовать",
  description:
    "Задачи бэклога и преподавателей («Делать») и исследовательские темы лаборатории («Исследовать») Университета Иннополис.",
};

export default function StudentsPage() {
  return (
    <Suspense fallback={<StudentsLoading />}>
      <StudentsHubContent />
    </Suspense>
  );
}

async function StudentsHubContent() {
  await connection();
  const [tasks, topics] = await Promise.all([
    fetchStudentTasks(),
    fetchStudentTopics(),
  ]);

  return <StudentHubClient initialTasks={tasks} initialTopics={topics} />;
}
