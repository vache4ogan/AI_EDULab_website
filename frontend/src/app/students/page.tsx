import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import StudentsLoading from "@/app/students/loading";
import { StudentCatalogClient } from "@/components/students/student-catalog-client";
import { fetchPublicResearch } from "@/lib/api/backend-client";

export const metadata: Metadata = {
  title: "Студентам — каталог исследований",
  description:
    "Публичный каталог исследований, научных статей, тем ВКР и задач лабораторий Университета Иннополис.",
};

interface StudentsPageProps {
  searchParams: Promise<{
    lab?: string;
    project?: string;
  }>;
}

export default function StudentsPage({ searchParams }: StudentsPageProps) {
  return (
    <Suspense fallback={<StudentsLoading />}>
      <StudentsCatalogContent searchParams={searchParams} />
    </Suspense>
  );
}

async function StudentsCatalogContent({ searchParams }: StudentsPageProps) {
  await connection();
  const params = await searchParams;
  const projects = await fetchPublicResearch();

  return (
    <StudentCatalogClient
      initialProjects={projects}
      initialLabId={params.lab}
      initialProjectId={params.project}
    />
  );
}
