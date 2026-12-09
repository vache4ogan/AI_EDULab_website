import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { FacultyPortalClient } from "@/components/faculty/faculty-portal-client";
import { fetchFacultyWorkspace } from "@/lib/api/backend-client";

export const metadata: Metadata = {
  title: "Преподавателям — внутренний раздел лаборатории",
  description:
    "Внутренний раздел для преподавателей и сотрудников лаборатории Университета Иннополис.",
};

export default function FacultyPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="h-10 w-72 animate-pulse rounded-lg bg-slate-200" />
          <div className="mt-6 h-96 animate-pulse rounded-xl bg-slate-200/60" />
        </div>
      }
    >
      <FacultyPageContent />
    </Suspense>
  );
}

async function FacultyPageContent() {
  await connection();
  const workspace = await fetchFacultyWorkspace();

  return (
    <FacultyPortalClient
      initialWorkspace={
        workspace ?? {
          papers: [],
          graduates: [],
          directions: [],
          tasks: [],
          topics: [],
        }
      }
    />
  );
}
