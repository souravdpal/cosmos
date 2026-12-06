import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { validate_session } from "@/lib/cookies/cookies";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import MathContent from "../../[id]/components/math-content";
import TeacherChatbot from "../teacher-chatbot";
import SubmissionFeed, { type SubmissionSummary } from "./submission-feed";

const PAGE_SIZE = 24;
export default function TestDashboardPage({ params }: { params: Promise<{ testId: string }> }) {
  return <Suspense fallback={<TestDashboardFallback/>}><TestDashboardContent params={params}/></Suspense>;
}

async function TestDashboardContent({ params }: { params: Promise<{ testId: string }> }) {
  const session = await validate_session();
  if (!session.ok || !session.id) redirect("/outh/u/login");
  const { testId } = await params;
  const test = await prisma.test.findUnique({ where: { id: testId }, select: { id: true, creator_id: true, name: true, examLevel: true, discribe: true, question: { orderBy: { sno: "asc" }, select: { id: true, sno: true, text: true, mark: true } } } });
  if (!test || test.creator_id !== String(session.id)) notFound();
  const [total, finalizedCount, grouped, rows] = await Promise.all([
    prisma.result.count({ where: { testId } }),
    prisma.result.count({ where: { testId, gradingStatus: "graded", questAnswered: { every: { marksAwarded: { not: null } } } } }),
    prisma.result.groupBy({ by: ["maxMarks"], where: { testId, gradingStatus: "graded", maxMarks: { gt: 0 } }, _avg: { marks: true }, _count: { _all: true } }),
    prisma.result.findMany({ where: { testId }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }], take: PAGE_SIZE + 1, select: { id: true, studentId: true, attempt: true, marks: true, maxMarks: true, estimatedMarks: true, gradingStatus: true, submittedAt: true, questAnswered: { select: { marksAwarded: true } } } }),
  ]);
  const avgCount = grouped.reduce((sum, row) => sum + row._count._all, 0);
  const averagePercent = avgCount ? Math.round(grouped.reduce((sum, row) => sum + ((row._avg.marks ?? 0) / row.maxMarks) * row._count._all, 0) / avgCount * 100) : null;
  const page = rows.slice(0, PAGE_SIZE);
  const users = page.length ? await User.find({ username: { $in: page.map((row) => row.studentId) } }, { username: 1, name: 1 }).lean() : [];
  const names = new Map(users.map((student) => [student.username, student.name]));
  const initialSubmissions: SubmissionSummary[] = page.map((row) => {
    const pendingCount = Math.max(test.question.length - row.questAnswered.filter((answer) => answer.marksAwarded !== null).length, row.questAnswered.filter((answer) => answer.marksAwarded === null).length);
    const finalized = row.gradingStatus === "graded" && row.questAnswered.length === test.question.length && pendingCount === 0;
    return { id: row.id, studentId: row.studentId, studentName: names.get(row.studentId) ?? row.studentId, attempt: row.attempt, marks: row.marks, maxMarks: row.maxMarks, estimatedMarks: row.estimatedMarks, gradingStatus: row.gradingStatus, pendingCount, finalized, submittedAt: row.submittedAt.toISOString() };
  });
  const countPending = await prisma.result.count({ where: { testId, OR: [{ gradingStatus: { not: "graded" } }, { questAnswered: { some: { marksAwarded: null } } }] } });
  const hasMore = rows.length > PAGE_SIZE;
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 lg:px-8 sm:py-12"><div className="mx-auto max-w-7xl">
    <Link href="/teacher" className="text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">← Teacher dashboard</Link>
    <header className="mt-5 flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-400">Test workspace</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{test.name}</h1>{test.examLevel && <p className="mt-2 text-slate-600 dark:text-slate-400">{test.examLevel}</p>}{test.discribe && <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-400">{test.discribe}</p>}</div><Link href={`/test/${encodeURIComponent(test.id)}`} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold hover:border-indigo-400 dark:border-slate-700">Preview test</Link></header>
    <section className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Submissions" value={String(total)}/><Metric label="To review" value={String(countPending)}/><Metric label="Finalized" value={String(finalizedCount)}/><Metric label="Class average" value={averagePercent === null ? "—" : `${averagePercent}%`}/></section>
    <section className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,.7fr)]"><div><h2 className="text-xl font-bold">Students who attempted</h2><p className="mt-1 text-sm text-slate-500">Open a student card to review every answer, save marks and feedback, then finalize the attempt.</p><SubmissionFeed testId={testId} initialSubmissions={initialSubmissions} initialCursor={initialSubmissions.at(-1)?.id ?? null} initialHasMore={hasMore}/></div><aside className="space-y-5"><div className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><h2 className="text-xl font-bold">Question overview</h2><div className="mt-4 space-y-3">{test.question.map((question) => <article key={question.id} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Question {question.sno} · {question.mark} marks</p><div className="mt-1 line-clamp-3 text-sm font-medium"><MathContent text={question.text}/></div></article>)}</div></div><TeacherChatbot testId={test.id}/></aside></section>
  </div></main>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><p className="text-sm text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div>; }
function TestDashboardFallback() { return <main className="min-h-screen bg-slate-50 px-4 py-10 dark:bg-slate-950"><div className="mx-auto max-w-7xl animate-pulse space-y-5"><div className="h-10 w-80 rounded-lg bg-slate-200 dark:bg-slate-800"/><div className="h-40 rounded-2xl bg-white dark:bg-slate-900"/><div className="h-72 rounded-2xl bg-white dark:bg-slate-900"/></div></main>; }
