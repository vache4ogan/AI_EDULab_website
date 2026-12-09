import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import StudentsLoading from "@/app/students/loading";
import { StudentCatalogClient } from "@/components/students/student-catalog-client";
import { fetchPublicResearchCatalog } from "@/lib/api/backend-client";

export const metadata: Metadata = {
  title: "Каталог исследований",
  description: "Проекты научных лабораторий Университета Иннополис и заявки на участие.",
};

export default function CatalogPage() {
  return (
    <Suspense fallback={<StudentsLoading />}>
      <CatalogContent />
    </Suspense>
  );
}

async function CatalogContent() {
  await connection();
  const { items, writeEnabled } = await fetchPublicResearchCatalog();
  return <StudentCatalogClient initialProjects={items} writeEnabled={writeEnabled} />;
}
