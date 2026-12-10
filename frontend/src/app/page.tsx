import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BookOpen, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

const audiences = [
  {
    href: "/students",
    title: "Студентам",
    description: "Выберите задачу для работы или тему для исследования.",
    action: "Открыть каталог",
    icon: GraduationCap,
    image: "/portal/student-microchip.webp",
    surface: "border-[#d3e4d6] bg-[#eaf4eb] hover:border-[#9cc4a7]",
    accent: "bg-[#d5e8d9] text-[#1f5838]",
    arrow: "bg-[#174b30] text-white",
  },
  {
    href: "/faculty",
    title: "Преподавателям",
    description: "Подайте сведения о публикациях и научной работе или предложите задачу студентам.",
    action: "Открыть формы",
    icon: BookOpen,
    image: "/portal/faculty-research.webp",
    surface: "border-[#e0daee] bg-[#f0edf7] hover:border-[#b9acce]",
    accent: "bg-[#e3dbf1] text-[#554176]",
    arrow: "bg-[#594473] text-white",
  },
];

export default function HomePage() {
  return (
    <section
      aria-labelledby="portal-title"
      className="bg-[radial-gradient(ellipse_at_top_left,#edf3ec,transparent_55%)]"
    >
      <div className="mx-auto max-w-6xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16 lg:px-8 lg:pb-22 lg:pt-20">
        <p className="text-sm font-semibold text-emerald-800 sm:text-base">
          Университет Иннополис
        </p>
        <h1
          id="portal-title"
          className="mt-3 max-w-4xl text-balance text-4xl font-semibold leading-[1.07] tracking-[-0.055em] text-slate-950 sm:text-6xl lg:text-7xl"
        >
          Научный портал лаборатории
        </h1>

        <ul className="mt-8 grid gap-4 sm:mt-11 md:grid-cols-2 md:gap-6">
          {audiences.map(({ href, title, description, action, icon: Icon, image, surface, accent, arrow }) => (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                className={cn(
                  "group relative isolate flex h-full flex-col overflow-hidden rounded-3xl border p-5 text-slate-950 transition-[border-color,box-shadow] hover:shadow-lg hover:shadow-slate-900/6 sm:p-8",
                  surface,
                )}
              >
                <div className="relative mb-4 h-24 sm:h-32">
                  <div
                    className={cn("flex size-11 items-center justify-center rounded-xl sm:size-13 sm:rounded-2xl", accent)}
                  >
                    <Icon className="size-5 sm:size-6" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <div className="pointer-events-none absolute -right-1 -top-2 h-full w-[46%] sm:-right-3 sm:h-[115%]">
                    <Image
                      src={image}
                      alt=""
                      fill
                      unoptimized
                      loading="eager"
                      className="object-contain object-right motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-rotate-3"
                    />
                  </div>
                </div>

                <h2 className="text-[clamp(1.65rem,4vw,2.5rem)] font-semibold leading-tight tracking-[-0.045em]">
                  {title}
                </h2>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-700 sm:text-base">
                  {description}
                </p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-5 sm:pt-7">
                  <span className="text-sm font-semibold sm:text-base">{action}</span>
                  <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full sm:size-11", arrow)}>
                    <ArrowUpRight
                      className="size-5 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
