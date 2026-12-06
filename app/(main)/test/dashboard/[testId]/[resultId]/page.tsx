import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { validate_session } from "@/lib/cookies/cookies";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import TeacherResultCard from "../../teacher-result-card";
import TeacherQuestionList from "../../teacher-question-list";

export default function StudentAttemptReview({ params }: { params: Promise<{ testId: string; resultId: string }> }) {
  return <Suspense fallback={<ReviewFallback />}><StudentAttemptReviewContent params={params} /></Suspense>;
}

async function StudentAttemptReviewContent({ params }: { params: Promise<{ testId: string; resultId: string }> }) {
  const session = await validate_session();
  if (!session.ok || !session.id) redirect("/outh/u/login");
  const { testId, resultId } = await params;
  const test = await prisma.test.findUnique({ where: { id: testId }, select: { id: true, name: true, creator_id: true, question: { select: { id: true } } } });
  if (!test || test.creator_id !== String(session.id)) notFound();
  const result = await prisma.result.findUnique({ where: { id: resultId }, include: {
    questAnswered: { orderBy: { question: { sno: "asc" } }, include: { question: { select: { id: true, text: true, mark: true, type: true, sno: true, options: { select: { id: true, text: true, iscorrect: true } } } } } },
    studentQuestions: { orderBy: { createdAt: "asc" }, take: 30, select: { id: true, question: true, teacherReply: true, createdAt: true, repliedAt: true } },
  } });
  if (!result || result.testId !== testId) notFound();
  const user = await User.findOne({ username: result.studentId }, { username: 1, name: 1 }).lean();
  const finalized = result.gradingStatus === "graded" && result.questAnswered.length > 0 && result.questAnswered.every((answer) => answer.marksAwarded !== null);
  const review = {
    id: result.id, testName: test.name,
    studentId: `${user?.name ?? result.studentId} (@${result.studentId})`,
    attempt: result.attempt, marks: result.marks, maxMarks: result.maxMarks,
    estimatedMarks: result.estimatedMarks, submittedAt: result.submittedAt.toLocaleString(), finalized, expectedAnswerCount: test.question.length,
    answers: result.questAnswered.map((answer) => ({
      id: answer.id, question: answer.question.text, questionNumber: answer.question.sno, maxMarks: answer.question.mark, type: answer.question.type,
      selectedOptions: answer.question.options.filter((option) => answer.selectedOptionIds.includes(option.id)).map((option) => option.text),
      correctOptions: answer.question.options.filter((option) => option.iscorrect).map((option) => option.text),
      textAnswer: answer.textAnswer, imageUrl: answer.imageUrl, ocrText: answer.ocrText, marksAwarded: answer.marksAwarded,
      estimatedMarks: answer.estimatedMarks, confidence: answer.confidence, feedback: answer.feedback,
    })),
  };
  const questions = result.studentQuestions.map((item) => ({ id: item.id, resultId: result.id, studentName: String(user?.name ?? result.studentId), studentUsername: result.studentId, question: item.question, teacherReply: item.teacherReply, createdAt: item.createdAt.toISOString(), repliedAt: item.repliedAt?.toISOString() ?? null }));
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 lg:px-8"><div className="mx-auto max-w-5xl"><Link href={`/test/dashboard/${encodeURIComponent(testId)}`} className="text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">← Back to {test.name}</Link><header className="my-6"><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">Individual student review</p><h1 className="mt-2 text-3xl font-bold">{user?.name ?? result.studentId}</h1><p className="mt-1 text-sm text-slate-500">@{result.studentId} · {test.name}</p></header><TeacherResultCard result={review}/>{questions.length > 0 && <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><h2 className="text-xl font-bold">Questions from this student</h2><TeacherQuestionList questions={questions}/></section>}</div></main>;
}

function ReviewFallback() {
  return <main className="min-h-screen bg-slate-50 px-4 py-8 dark:bg-slate-950 sm:px-6"><div className="mx-auto max-w-5xl animate-pulse space-y-5"><div className="h-5 w-40 rounded bg-slate-200 dark:bg-slate-800"/><div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800"/><div className="h-[32rem] rounded-3xl bg-slate-200 dark:bg-slate-800"/></div></main>;
}
