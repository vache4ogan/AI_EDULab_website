import type { Metadata } from "next";
import { FacultyPortalClient } from "@/components/faculty/faculty-portal-client";

export const metadata: Metadata = {
  title: "Преподавателям — сбор информации",
  description:
    "Формы сбора информации от преподавателей лаборатории Университета Иннополис.",
};

export default function FacultyPage() {
  return <FacultyPortalClient />;
}
