import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Toaster } from "sonner";
import HomePage from "@/app/page";
import StudentsLoading from "@/app/students/loading";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { FacultyPortalClient } from "@/components/faculty/faculty-portal-client";
import { StudentHubClient } from "@/components/students/student-hub-client";
import { Button } from "@/components/ui/button";
import type { StudentTasksResponse, StudentTopicsResponse } from "@/lib/types/portal";
import { portalFetch } from "./bridge";

function StudentsPage() {
  const [catalog, setCatalog] = useState<{ tasks: StudentTasksResponse; topics: StudentTopicsResponse } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    portalFetch("/api/students/catalog").then(async (response) => {
      if (!response.ok) throw new Error("Каталог недоступен.");
      const data = await response.json();
      if (active) setCatalog(data as NonNullable<typeof catalog>);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);
  if (catalog) return <StudentHubClient initialTasks={catalog.tasks} initialTopics={catalog.topics} />;
  if (failed) return <section className="mx-auto max-w-6xl px-4 py-10" role="status">
    <h1 className="text-2xl font-semibold">Не удалось загрузить каталог</h1>
    <Button className="mt-4" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>
      Попробовать снова
    </Button>
  </section>;
  return <StudentsLoading />;
}

const pages = { students: StudentsPage, faculty: FacultyPortalClient };
const page = document.body.dataset.page;
const Page = page === "students" || page === "faculty" ? pages[page] : HomePage;
createRoot(document.getElementById("root")!).render(<>
  <SiteHeader />
  <main className="flex-1"><Page /></main>
  <SiteFooter />
  <Toaster position="bottom-right" richColors closeButton />
</>);
