import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { validate_session } from "@/lib/cookies/cookies";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import StudentChatbot from "../../dashboard/student-chatbot";
import StudentResultFeed from "./student-result-feed";
import type { StudentResultView } from "../../dashboard/student-result-card";
import { connectDB } from "@/lib/config/mongodb";
import StudyGroup from "@/lib/db/models/StudyGroup";

const PAGE_SIZE = 12;
export default function StudentTestDashboard({ params }: { params: Promise<{ testId: string }> }) {
  return <Suspense fallback={<main className="min-h-screen bg-slate-50 p-8 dark:bg-slate-950"><div className="mx-auto max-w-5xl animate-pulse space-y-4"><div className="h-10 w-80 rounded bg-slate-200 dark:bg-slate-800"/><div className="h-40 rounded-3xl bg-slate-200 dark:bg-slate-800"/></div></main>}><StudentTestDashboardContent params={params}/></Suspense>;
}

async function StudentTestDashboardContent({ params }: { params: Promise<{ testId: string }> }) {
  const session = await validate_session();
  if (!session.ok || !session.id) redirect("/outh/u/login");
  const user = await User.findById(String(session.id)).select({ username: 1 }).lean();
  if (typeof user?.username !== "string") redirect("/test/student");
  const { testId } = await params;
  const test = await prisma.test.findUnique({ where: { id: testId }, select: { id: true, name: true, examLevel: true, restricted: true, is_attempt_many: true, student: { select: { username: true } } } });
  if (!test) notFound();
  if (test.restricted && !test.student.some((student) => student.username === user.username)) {
    await connectDB();
    const allowed = await StudyGroup.exists({ sharedTests: testId, "members.userId": String(session.id) });
    if (!allowed) notFound();
  }
  const rows = await prisma.result.findMany({ where: { testId, studentId: user.username }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }], take: PAGE_SIZE + 1, include: {
    test: { select: { id: true, name: true, examLevel: true } },
    questAnswered: { orderBy: { question: { sno: "asc" } }, include: { question: { include: { options: { select: { id: true, text: true, iscorrect: true } } } } } },
    studentQuestions: { orderBy: { createdAt: "asc" }, select: { id: true, question: true, teacherReply: true, createdAt: true, repliedAt: true } },
  } });
  const hasMore = rows.length > PAGE_SIZE;
  const initialResults: StudentResultView[] = rows.slice(0, PAGE_SIZE).map((result) => ({ ...result, submittedAt: result.submittedAt.toISOString(), studentQuestions: result.studentQuestions.map((item) => ({ ...item, createdAt: item.createdAt.toLocaleString(), repliedAt: item.repliedAt?.toLocaleString() ?? null })) }));
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 lg:px-8"><div className="mx-auto max-w-6xl">
    <Link href="/test/student" className="text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">← All tests</Link>
    <header className="mt-5"><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">Your test results</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{test.name}</h1>{test.examLevel && <p className="mt-2 text-slate-500">{test.examLevel}</p>}<p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">This page contains only your attempts for this test. Pending teacher marks stay provisional until they are finalized.</p></header>
    {testId && <StudentResultFeed testId={testId} initialResults={initialResults} initialCursor={initialResults.at(-1)?.id ?? null} initialHasMore={hasMore}/>}
    <StudentChatbot testId={testId}/>
    {test.is_attempt_many && <div className="mt-6"><Link href={`/test/${encodeURIComponent(testId)}`} className="inline-flex min-h-11 items-center rounded-xl bg-indigo-600 px-4 font-semibold text-white hover:bg-indigo-500">Take this test again</Link></div>}
  </div></main>;
}
