import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, ClipboardCheck } from "lucide-react";
import { prisma } from "@/lib/config/prisma";
import { validate_session } from "@/lib/cookies/cookies";
import TeacherTestFeed from "./teacher-test-feed";

const PAGE_SIZE = 24;
export default function TeacherDashboardPage() { return <Suspense fallback={<TeacherFallback/>}><TeacherDashboardContent/></Suspense>; }
async function TeacherDashboardContent() {
  const session = await validate_session();
  if (!session.ok || !session.id) redirect("/outh/u/login");
  const creatorId = String(session.id);
  const [totalTests, totalSubmissions, pending, rows] = await Promise.all([
    prisma.test.count({ where: { creator_id: creatorId } }),
    prisma.result.count({ where: { test: { creator_id: creatorId } } }),
    prisma.result.count({ where: { test: { creator_id: creatorId }, OR: [{ gradingStatus: { not: "graded" } }, { questAnswered: { some: { marksAwarded: null } } }] } }),
    prisma.test.findMany({ where: { creator_id: creatorId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: PAGE_SIZE + 1, select: { id: true, name: true, examLevel: true, question: { select: { id: true } }, _count: { select: { result: true } } } }),
  ]);
  const page = rows.slice(0, PAGE_SIZE);
  const initialTests = page.map((test) => ({ id: test.id, name: test.name, examLevel: test.examLevel, questionCount: test.question.length, submissionCount: test._count.result }));
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-12"><div className="mx-auto max-w-7xl">
    <Link href="/home" className="text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">← Home</Link>
    <header className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">Creator workspace</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Teacher dashboard</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">Choose a test, then review each student’s attempt individually and publish final marks.</p></div><Link href="/test/new?mode=tutor&console=hybrid" className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500">Create a test</Link></header>
    <section className="mt-7 grid gap-3 sm:grid-cols-3"><Metric icon={<ClipboardCheck size={18}/>} label="Tests created" value={totalTests}/><Metric icon={<BarChart3 size={18}/>} label="Submissions" value={totalSubmissions}/><Metric icon={<ClipboardCheck size={18}/>} label="Reviews to finish" value={pending}/></section>
    <section className="mt-9"><h2 className="text-xl font-bold">Your tests</h2><p className="mt-1 text-sm text-slate-500">Test cards load as you scroll, so large histories stay quick.</p><TeacherTestFeed initialTests={initialTests} initialCursor={page.at(-1)?.id ?? null} initialHasMore={rows.length > PAGE_SIZE}/></section>
  </div></main>;
}
function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) { return <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-2 text-slate-500">{icon}<span className="text-xs font-semibold uppercase tracking-wide">{label}</span></div><p className="mt-2 text-3xl font-bold">{value}</p></div>; }
function TeacherFallback() { return <main className="min-h-screen bg-slate-50 p-6 dark:bg-slate-950"><div className="mx-auto max-w-7xl animate-pulse space-y-5"><div className="h-10 w-80 rounded-xl bg-slate-200 dark:bg-slate-800"/><div className="h-32 rounded-3xl bg-slate-200 dark:bg-slate-800"/><div className="h-80 rounded-3xl bg-slate-200 dark:bg-slate-800"/></div></main>; }
