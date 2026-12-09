import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200/80 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="font-medium text-slate-800">
            Портал научно-исследовательских лабораторий Университета Иннополис
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Инициатор проекта — лаборатория «ИИ в образовании». Открыто для студентов Иннополиса и
            внешних университетов.
          </p>
        </div>
        <div className="flex items-center gap-5 text-xs font-medium">
          <Link href="/students" className="text-slate-600 hover:text-emerald-700 transition-colors">
            Каталог исследований
          </Link>
          <Link href="/faculty" className="text-slate-600 hover:text-emerald-700 transition-colors">
            Раздел преподавателей
          </Link>
        </div>
      </div>
    </footer>
  );
}
