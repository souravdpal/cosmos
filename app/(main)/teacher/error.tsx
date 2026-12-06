"use client";

export default function TeacherDashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="mx-auto grid min-h-[60vh] max-w-2xl place-items-center px-4 py-12"><section className="w-full rounded-3xl border border-amber-200 bg-white p-7 text-center shadow-sm dark:border-amber-900 dark:bg-slate-900"><h1 className="text-2xl font-bold">Teacher dashboard couldn’t load</h1><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Your test records are still saved. Retry to reload the dashboard.</p><button type="button" onClick={reset} className="mt-5 min-h-11 rounded-xl bg-indigo-600 px-5 font-semibold text-white">Try again</button></section></main>;
}
