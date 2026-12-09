import type { Metadata } from "next";
import { Suspense } from "react";
import { FacultyLoginGate } from "@/components/faculty/faculty-login-gate";
import { FacultyPortalClient } from "@/components/faculty/faculty-portal-client";
import { isFacultyAuthenticated, isUsingDemoPassword } from "@/lib/auth/faculty-auth";
import { getResearchRepository } from "@/lib/storage";

export const metadata: Metadata = {
  title: "Преподавателям — управление исследованиями",
  description:
    "Защищённый раздел для преподавателей и сотрудников лабораторий Университета Иннополис.",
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
  const authenticated = await isFacultyAuthenticated();

  if (!authenticated) {
    return <FacultyLoginGate demoPasswordMode={isUsingDemoPassword()} />;
  }

  const repo = getResearchRepository();
  const [researchItems, applications] = await Promise.all([
    repo.listAllResearch(),
    repo.listApplications(),
  ]);

  return (
    <FacultyPortalClient
      initialResearch={researchItems}
      initialApplications={applications}
      storageStatus={repo.getStorageStatus()}
    />
  );
}
