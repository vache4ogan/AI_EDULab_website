export default function StudentsLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="h-6 w-56 animate-pulse rounded-full bg-slate-200" />
      <div className="mt-4 h-10 w-2/3 animate-pulse rounded-lg bg-slate-200" />
      <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-slate-200" />

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="h-32 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="h-32 animate-pulse rounded-xl bg-slate-200/70" />
      </div>

      <div className="mt-8 h-28 animate-pulse rounded-xl bg-slate-200/70" />

      <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="h-72 animate-pulse rounded-xl bg-slate-200/60" />
        ))}
      </div>
    </div>
  );
}
