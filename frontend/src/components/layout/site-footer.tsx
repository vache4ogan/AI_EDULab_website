import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200/80 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="text-slate-600">
          Университет Иннополис · Научный портал лабораторий
        </p>
        <div className="flex items-center gap-5 font-medium">
          <Link href="/students" className="text-slate-600 hover:text-emerald-700 transition-colors">
            Студентам
          </Link>
          <Link href="/faculty" className="text-slate-600 hover:text-emerald-700 transition-colors">
            Преподавателям
          </Link>
        </div>
      </div>
    </footer>
  );
}
