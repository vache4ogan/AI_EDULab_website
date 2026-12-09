import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center px-4 py-24 text-center">
      <p className="font-mono text-sm font-semibold text-emerald-700">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
        Страница не найдена
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Возможно, ссылка устарела или страница была перемещена.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link href="/students/catalog">Каталог исследований</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            На главную
          </Link>
        </Button>
      </div>
    </div>
  );
}
