import { cookies } from "next/headers";
import { PublicResearchItem, ResearchItem, StudentApplication } from "@/lib/types/domain";

export interface StorageStatus {
  mode: "demo" | "google_sheets";
  writeEnabled: boolean;
  spreadsheetConfigured: boolean;
  oauthConfigured: boolean;
}

export interface FacultyDashboardData {
  researchItems: ResearchItem[];
  applications: StudentApplication[];
  storageStatus: StorageStatus;
}

export interface FacultyAuthStatus {
  authenticated: boolean;
  demoPasswordMode: boolean;
}

function getBackendBaseUrl(): string {
  return (process.env.BACKEND_URL || "http://127.0.0.1:8080").replace(/\/+$/, "");
}

async function getForwardedCookieHeader(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

export interface PublicResearchCatalog {
  items: PublicResearchItem[];
  writeEnabled: boolean;
}

export async function fetchPublicResearchCatalog(): Promise<PublicResearchCatalog> {
  const res = await fetch(`${getBackendBaseUrl()}/api/research`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Backend /api/research returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    items?: PublicResearchItem[];
    writeEnabled?: boolean;
  };
  return {
    items: data.items ?? [],
    writeEnabled: Boolean(data.writeEnabled),
  };
}

export async function fetchPublicResearch(): Promise<PublicResearchItem[]> {
  const catalog = await fetchPublicResearchCatalog();
  return catalog.items;
}

export async function fetchFacultyAuthStatus(): Promise<FacultyAuthStatus> {
  const cookieHeader = await getForwardedCookieHeader();
  const res = await fetch(`${getBackendBaseUrl()}/api/faculty/auth`, {
    cache: "no-store",
    headers: cookieHeader ? { cookie: cookieHeader } : undefined,
  });
  if (!res.ok) {
    return { authenticated: false, demoPasswordMode: false };
  }
  return (await res.json()) as FacultyAuthStatus;
}

export async function fetchFacultyDashboard(): Promise<FacultyDashboardData | null> {
  const cookieHeader = await getForwardedCookieHeader();
  const res = await fetch(`${getBackendBaseUrl()}/api/faculty/research`, {
    cache: "no-store",
    headers: cookieHeader ? { cookie: cookieHeader } : undefined,
  });
  if (res.status === 401) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Backend /api/faculty/research returned HTTP ${res.status}`);
  }
  return (await res.json()) as FacultyDashboardData;
}

export async function fetchStudentTasks(): Promise<
  import("@/lib/types/portal").StudentTasksResponse
> {
  const res = await fetch(`${getBackendBaseUrl()}/api/students/tasks`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Backend /api/students/tasks returned HTTP ${res.status}`);
  }
  return (await res.json()) as import("@/lib/types/portal").StudentTasksResponse;
}

export async function fetchStudentTopics(): Promise<
  import("@/lib/types/portal").StudentTopicsResponse
> {
  const res = await fetch(`${getBackendBaseUrl()}/api/students/topics`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Backend /api/students/topics returned HTTP ${res.status}`);
  }
  return (await res.json()) as import("@/lib/types/portal").StudentTopicsResponse;
}

export async function fetchFacultyWorkspace(): Promise<
  import("@/lib/types/portal").FacultyWorkspace | null
> {
  const cookieHeader = await getForwardedCookieHeader();
  const res = await fetch(`${getBackendBaseUrl()}/api/faculty/workspace`, {
    cache: "no-store",
    headers: cookieHeader ? { cookie: cookieHeader } : undefined,
  });
  if (res.status === 401) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Backend /api/faculty/workspace returned HTTP ${res.status}`);
  }
  return (await res.json()) as import("@/lib/types/portal").FacultyWorkspace;
}
