import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, BookOpenCheck, CircleHelp, TrendingUp } from "lucide-react";
import { prisma } from "@/lib/config/prisma";
import { validate_session } from "@/lib/cookies/cookies";
import User from "@/lib/db/models/User";

export default function StatsPage() {
  return <Suspense fallback={<StatsFallback />}><StatsContent /></Suspense>;
}

async function StatsContent() {
  const session = await validate_session();
  if (!session.ok || !session.id) redirect("/outh/u/login");
  const user = await User.findById(String(session.id)).select({ username: 1 }).lean();
  const results = user?.username ? await prisma.result.findMany({
    where: { studentId: user.username },
    orderBy: { submittedAt: "desc" },
    take: 50,
    include: {
      test: { select: { name: true } },
      questAnswered: {
        include: { question: { select: { text: true, mark: true, explain: true } } },
      },
    },
  }) : [];
  const graded = results.filter((result) => result.gradingStatus === "graded" && result.maxMarks > 0);
  const average = graded.length
    ? Math.round(graded.reduce((sum, result) => sum + result.marks / result.maxMarks, 0) / graded.length * 100)
    : null;
  const needsReview = results.filter((result) => result.gradingStatus !== "graded").length;
  const questionMap = new Map<string, { test: string; text: string; explain: string; total: number; got: number; count: number }>();
  for (const result of results) for (const answer of result.questAnswered) {
    if (answer.marksAwarded === null || answer.question.mark <= 0) continue;
    const key = `${result.test.name}:${answer.question.text}`;
    const item = questionMap.get(key) ?? { test: result.test.name, text: answer.question.text, explain: answer.question.explain, total: answer.question.mark, got: 0, count: 0 };
    item.got += answer.marksAwarded / answer.question.mark;
    item.count += 1;
    questionMap.set(key, item);
  }
  const reviewTopics = [...questionMap.values()]
    .map((item) => ({ ...item, percent: Math.round(item.got / item.count * 100) }))
    .sort((a, b) => a.percent - b.percent)
    .slice(0, 5);
  const recent = [...graded].slice(0, 8).reverse();

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-7xl">
        <Link href="/home" className="text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">← Home</Link>
        <header className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">Your learning patterns</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Analysis</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">A private view of your graded attempts, score trend, and questions to revisit.</p></div>
          <Link href="/test/dashboard" className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500">Review all results</Link>
        </header>

        <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Progress summary">
          <Metric icon={<BookOpenCheck size={19} />} label="Attempts" value={String(results.length)} />
          <Metric icon={<TrendingUp size={19} />} label="Graded average" value={average === null ? "—" : `${average}%`} />
          <Metric icon={<CircleHelp size={19} />} label="Awaiting review" value={String(needsReview)} />
          <Metric icon={<BarChart3 size={19} />} label="Graded attempts" value={String(graded.length)} />
        </section>

        <div className="mt-7 grid gap-6 xl:grid-cols-[1.15fr_.85fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
            <div><h2 className="text-xl font-bold">Score trend</h2><p className="mt-1 text-sm text-slate-500">Official marks from your latest fully graded attempts.</p></div>
            {recent.length === 0 ? <Empty text="Your score trend will appear after a test has been fully graded." /> : <div className="mt-7 flex min-h-64 items-end gap-2 border-b border-slate-200 pb-2 dark:border-slate-700 sm:gap-4">{recent.map((result) => {
              const percent = Math.max(4, Math.round(result.marks / result.maxMarks * 100));
              return <div key={result.id} className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-2" title={`${result.test.name}: ${result.marks}/${result.maxMarks}`}><span className="text-[11px] font-semibold text-slate-500">{percent}%</span><div className="w-full max-w-12 rounded-t-xl bg-gradient-to-t from-indigo-600 to-violet-400 transition group-hover:from-indigo-500" style={{ height: `${percent * 1.65}px` }} /><span className="w-full truncate text-center text-[10px] text-slate-500 sm:text-xs">{result.test.name}</span></div>;
            })}</div>}
          </section>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
            <div><h2 className="text-xl font-bold">Questions to revisit</h2><p className="mt-1 text-sm text-slate-500">Lowest-scoring reviewed questions from your recent attempts.</p></div>
            {reviewTopics.length === 0 ? <Empty text="Reviewed questions will appear here after your first graded attempt." /> : <div className="mt-5 space-y-3">{reviewTopics.map((item, index) => <article key={`${item.test}-${index}`} className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">{item.test}</p><p className="mt-1 line-clamp-2 text-sm font-medium">{item.text}</p></div><span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-200">{item.percent}%</span></div>{item.explain && <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{item.explain}</p>}</article>)}</div>}
          </section>
        </div>
      </div>
    </main>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-300">{icon}<span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span></div><p className="mt-3 text-3xl font-bold">{value}</p></article>;
}
function Empty({ text }: { text: string }) { return <p className="mt-6 rounded-2xl border border-dashed border-slate-300 p-5 text-sm text-slate-500 dark:border-slate-700">{text}</p>; }
function StatsFallback() { return <main className="min-h-screen bg-slate-50 p-6 dark:bg-slate-950"><div className="mx-auto max-w-7xl animate-pulse space-y-5"><div className="h-10 w-72 rounded-xl bg-slate-200 dark:bg-slate-800" /><div className="h-36 rounded-3xl bg-slate-200 dark:bg-slate-800" /><div className="h-80 rounded-3xl bg-slate-200 dark:bg-slate-800" /></div></main>; }
