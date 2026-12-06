import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import { getCurrentTestUser } from "@/lib/tests/access";

const PAGE_SIZE = 24;
export async function GET(request: Request, { params }: { params: Promise<{ testId: string }> }) {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to review submissions." }, { status: 401 });
  const { testId } = await params;
  const test = await prisma.test.findUnique({ where: { id: testId }, select: { id: true, creator_id: true, question: { select: { id: true, mark: true } } } });
  if (!test || test.creator_id !== user.id) return NextResponse.json({ message: "Test not found." }, { status: 404 });
  const cursor = new URL(request.url).searchParams.get("cursor");
  const rows = await prisma.result.findMany({
    where: { testId }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }], take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, studentId: true, attempt: true, marks: true, maxMarks: true, estimatedMarks: true, gradingStatus: true, submittedAt: true, questAnswered: { select: { marksAwarded: true } } },
  });
  const page = rows.slice(0, PAGE_SIZE);
  const users = page.length ? await User.find({ username: { $in: page.map((row) => row.studentId) } }, { username: 1, name: 1 }).lean() : [];
  const names = new Map(users.map((student) => [student.username, student.name]));
  const submissions = page.map((result) => {
    const pendingCount = Math.max(test.question.length - result.questAnswered.filter((answer) => answer.marksAwarded !== null).length, result.questAnswered.filter((answer) => answer.marksAwarded === null).length);
    const finalized = result.gradingStatus === "graded" && result.questAnswered.length === test.question.length && pendingCount === 0;
    return { id: result.id, studentId: result.studentId, studentName: names.get(result.studentId) ?? result.studentId, attempt: result.attempt, marks: result.marks, maxMarks: result.maxMarks, estimatedMarks: result.estimatedMarks, gradingStatus: result.gradingStatus, pendingCount, finalized, submittedAt: result.submittedAt.toISOString() };
  });
  const hasMore = rows.length > PAGE_SIZE;
  return NextResponse.json({ submissions, nextCursor: hasMore ? page.at(-1)?.id ?? null : null, hasMore });
}
