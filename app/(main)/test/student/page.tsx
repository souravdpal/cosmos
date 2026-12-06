import { Suspense } from "react";
import { redirect } from "next/navigation";
import StudentTestFeed from "./student-test-feed";
import { validate_session } from "@/lib/cookies/cookies";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import { getGroupSharedTestIds } from "@/lib/social/groups";

const PAGE_SIZE = 24;

async function StudentTests() {
  const session = await validate_session();
  if (!session.ok || !session.id) redirect("/");
  const user = await User.findById(String(session.id)).select({ username: 1, hiddenTestIds: 1 }).lean();
  const username = typeof user?.username === "string" ? user.username : null;
  const groupTestIds = await getGroupSharedTestIds(String(session.id));
  const enrollments = username ? await prisma.courseEnrollment.findMany({ where: { studentId: username }, select: { courseId: true } }) : [];
  const courseTestIds = enrollments.length ? (await prisma.test.findMany({ where: { courseId: { in: enrollments.map((item) => item.courseId) } }, select: { id: true } })).map((test) => test.id) : [];
  const rows = await prisma.test.findMany({
    where: {
      AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }],
      OR: [{ restricted: false }, ...(username ? [{ student: { some: { username } } }] : []), ...(groupTestIds.length ? [{ id: { in: groupTestIds } }] : []), ...(courseTestIds.length ? [{ id: { in: courseTestIds } }] : [])],
      id: { notIn: user?.hiddenTestIds ?? [] },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: PAGE_SIZE + 1,
    select: { id: true, name: true, examLevel: true, duration: true, discribe: true, is_attempt_many: true, _count: { select: { question: true } } },
  });
  const page = rows.slice(0, PAGE_SIZE);
  const latestRows = username ? await Promise.all(page.map((test) => prisma.result.findFirst({
    where: { studentId: username, testId: test.id }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    select: { id: true, testId: true, attempt: true, marks: true, maxMarks: true, estimatedMarks: true, gradingStatus: true },
  }))) : [];
  const latest = new Map(latestRows.filter((row): row is NonNullable<typeof row> => row !== null).map((row) => [row.testId, row]));
  const initialTests = page.map((test) => ({ ...test, questionCount: test._count.question, latestAttempt: latest.get(test.id) ?? null }));
  return <StudentTestFeed initialTests={initialTests} initialCursor={page.at(-1)?.id ?? null} initialHasMore={rows.length > PAGE_SIZE} />;
}

export default function Page() {
  return <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 lg:px-8"><div className="mx-auto max-w-7xl">
    <header className="mb-8"><p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-600">Student dashboard</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Available tests</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">Open a test to continue, or select a completed test to see only your results for that exam.</p></header>
    <Suspense fallback={<div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-52 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />)}</div>}><StudentTests /></Suspense>
  </div></main>;
}
