import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { validate_session } from "@/lib/cookies/cookies";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import StudentTestHistory from "./student-test-history";

const PAGE_SIZE = 24;
export default function ResultsDashboard() { return <Suspense fallback={<DashboardFallback/>}><DashboardContent/></Suspense>; }
async function DashboardContent() {
  const session = await validate_session(); if (!session.ok || !session.id) redirect("/outh/u/login");
  const user = await User.findById(String(session.id)).select({ username: 1, hiddenTestIds: 1 }).lean();
  if (!user?.username) return <main className="min-h-screen bg-slate-50 p-8 dark:bg-slate-950"><div className="mx-auto max-w-5xl rounded-2xl bg-white p-8 dark:bg-slate-900"><h1 className="text-2xl font-bold">Your test dashboards</h1><p className="mt-2 text-slate-500">Set a username to connect your submissions to your account.</p><Link className="mt-4 inline-block font-semibold text-indigo-600" href="/test/student">Open available tests →</Link></div></main>;
  const hiddenTestIds = user.hiddenTestIds ?? [];
  const rows = await prisma.test.findMany({ where: { id: { notIn: hiddenTestIds }, result: { some: { studentId: user.username } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: PAGE_SIZE + 1, select: { id: true, name: true, examLevel: true } });
  const page = rows.slice(0, PAGE_SIZE);
  const [countRows, latestRows] = await Promise.all([
    page.length ? prisma.result.groupBy({ by: ["testId"], where: { studentId: user.username, testId: { in: page.map((test) => test.id) } }, _count: { _all: true } }) : Promise.resolve([]),
    Promise.all(page.map((test) => prisma.result.findFirst({ where: { studentId: user.username!, testId: test.id }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }], select: { id: true, testId: true, attempt: true, marks: true, maxMarks: true, gradingStatus: true, submittedAt: true } }))),
  ]);
  const latest = new Map(latestRows.filter((row): row is NonNullable<typeof row> => row !== null).map((row) => [row.testId, row]));
  const counts = new Map(countRows.map((row) => [row.testId, row._count._all]));
  const initialTests = page.flatMap((test) => { const result = latest.get(test.id); return result ? [{ ...test, attempts: counts.get(test.id) ?? 0, latestAttempt: { ...result, submittedAt: result.submittedAt.toISOString() } }] : []; });
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-12"><div className="mx-auto max-w-7xl"><header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">Student results</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Your tests, separated</h1><p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">Each card opens a dashboard for one test only, with that exam’s attempts, answers, teacher feedback, and final marks.</p></div><div className="flex flex-wrap gap-2"><Link href="/test/dashboard/hidden" className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold dark:border-slate-700">Hidden tests</Link><Link href="/test/student" className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold dark:border-slate-700">Find a test</Link><Link href="/teacher" className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">Teacher dashboard</Link></div></header><StudentTestHistory initialTests={initialTests} initialCursor={page.at(-1)?.id ?? null} initialHasMore={rows.length > PAGE_SIZE}/></div></main>;
}
function DashboardFallback() { return <main className="min-h-screen bg-slate-50 p-6 dark:bg-slate-950"><div className="mx-auto max-w-7xl animate-pulse space-y-5"><div className="h-10 w-80 rounded-xl bg-slate-200 dark:bg-slate-800"/><div className="h-64 rounded-3xl bg-slate-200 dark:bg-slate-800"/></div></main>; }
