import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";
import { connectDB } from "@/lib/config/mongodb";
import StudyGroup from "@/lib/db/models/StudyGroup";

const PAGE_SIZE = 12;
export async function GET(request: Request, { params }: { params: Promise<{ testId: string }> }) {
  const user = await getCurrentTestUser();
  if (!user?.username) return NextResponse.json({ message: "Sign in with a username to view results." }, { status: 401 });
  const { testId } = await params;
  const test = await prisma.test.findUnique({ where: { id: testId }, select: { id: true, name: true, examLevel: true, creator_id: true, restricted: true, student: { select: { username: true } } } });
  if (!test) return NextResponse.json({ message: "Test not found." }, { status: 404 });
  if (test.restricted && !test.student.some((student) => student.username === user.username)) {
    await connectDB();
    const allowed = await StudyGroup.exists({ sharedTests: testId, "members.userId": user.id });
    if (!allowed) return NextResponse.json({ message: "Test not found." }, { status: 404 });
  }
  const cursor = new URL(request.url).searchParams.get("cursor");
  const rows = await prisma.result.findMany({
    where: { testId, studentId: user.username }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }], take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      test: { select: { id: true, name: true, examLevel: true } },
      questAnswered: { orderBy: { question: { sno: "asc" } }, include: { question: { include: { options: { select: { id: true, text: true, iscorrect: true } } } } } },
      studentQuestions: { orderBy: { createdAt: "asc" }, select: { id: true, question: true, teacherReply: true, createdAt: true, repliedAt: true } },
    },
  });
  const hasMore = rows.length > PAGE_SIZE;
  const results = rows.slice(0, PAGE_SIZE).map((result) => ({ ...result, submittedAt: result.submittedAt.toISOString(), studentQuestions: result.studentQuestions.map((item) => ({ ...item, createdAt: item.createdAt.toLocaleString(), repliedAt: item.repliedAt?.toLocaleString() ?? null })) }));
  return NextResponse.json({ results, nextCursor: hasMore ? results.at(-1)?.id ?? null : null, hasMore });
}
