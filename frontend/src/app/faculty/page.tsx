import type { Metadata } from "next";
import { Suspense } from "react";
import { FacultyLoginGate } from "@/components/faculty/faculty-login-gate";
import { FacultyPortalClient } from "@/components/faculty/faculty-portal-client";
import { fetchFacultyAuthStatus, fetchFacultyDashboard } from "@/lib/api/backend-client";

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
  const authStatus = await fetchFacultyAuthStatus();

  if (!authStatus.authenticated) {
    return <FacultyLoginGate demoPasswordMode={authStatus.demoPasswordMode} />;
  }

  const dashboard = await fetchFacultyDashboard();
  if (!dashboard) {
    return <FacultyLoginGate demoPasswordMode={authStatus.demoPasswordMode} />;
  }

  return (
    <FacultyPortalClient
      initialResearch={dashboard.researchItems}
      initialApplications={dashboard.applications}
      storageStatus={dashboard.storageStatus}
    />
  );
}
