import Link from "next/link";
import { ArrowRight, GraduationCap, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";

export default function HomePage() {
  return (
    <div className="flex flex-col">
      <section className="bg-white">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-xl">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl sm:leading-[1.15]">
              Научный портал лаборатории Университета Иннополис
            </h1>
            <p className="mt-3.5 text-base leading-relaxed text-slate-600">
              Задачи, исследовательские темы, планируемые статьи и направления работы лаборатории.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <Card className="flex flex-col justify-between border-slate-200 transition-colors hover:border-emerald-300">
              <CardHeader className="pb-4">
                <div className="mb-3 flex h-9.5 w-9.5 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-semibold leading-snug tracking-tight text-slate-900">
                  Студентам
                </h2>
                <CardDescription>
                  Открытые задачи («Делать») и исследовательские темы («Исследовать»).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild className="w-full sm:w-auto">
                  <Link href="/students">
                    Открыть раздел
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card className="flex flex-col justify-between border-slate-200 transition-colors hover:border-slate-300">
              <CardHeader className="pb-4">
                <div className="mb-3 flex h-9.5 w-9.5 items-center justify-center rounded-lg bg-slate-100 text-slate-800 border border-slate-200">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-semibold leading-snug tracking-tight text-slate-900">
                  Преподавателям
                </h2>
                <CardDescription>
                  Формы сбора: статьи, магистранты и аспиранты, направления исследований и задачи.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild variant="secondary" className="w-full sm:w-auto">
                  <Link href="/faculty">
                    Перейти в раздел
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  );
}
