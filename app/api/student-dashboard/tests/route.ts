import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";
import { getGroupSharedTestIds } from "@/lib/social/groups";
import User from "@/lib/db/models/User";

const PAGE_SIZE = 24;

export async function GET(request: Request) {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to view tests." }, { status: 401 });
  const cursor = new URL(request.url).searchParams.get("cursor");
  const groupTestIds = await getGroupSharedTestIds(user.id);
  const account = await User.findById(user.id).select({ hiddenTestIds: 1 }).lean();
  const enrollments = user.username ? await prisma.courseEnrollment.findMany({ where: { studentId: user.username }, select: { courseId: true } }) : [];
  const courseTestIds = enrollments.length ? (await prisma.test.findMany({ where: { courseId: { in: enrollments.map((item) => item.courseId) } }, select: { id: true } })).map((test) => test.id) : [];
  const rows = await prisma.test.findMany({
    where: {
      id: { notIn: account?.hiddenTestIds ?? [] },
      AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }],
      OR: [{ restricted: false }, ...(user.username ? [{ student: { some: { username: user.username } } }] : []), ...(groupTestIds.length ? [{ id: { in: groupTestIds } }] : []), ...(courseTestIds.length ? [{ id: { in: courseTestIds } }] : [])],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, name: true, examLevel: true, duration: true, discribe: true, is_attempt_many: true, createdAt: true, _count: { select: { question: true } } },
  });
  const page = rows.slice(0, PAGE_SIZE);
  const latestRows = user.username ? await Promise.all(page.map((test) => prisma.result.findFirst({
    where: { studentId: user.username!, testId: test.id }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    select: { id: true, testId: true, attempt: true, marks: true, maxMarks: true, estimatedMarks: true, gradingStatus: true },
  }))) : [];
  const latest = new Map(latestRows.filter((row): row is NonNullable<typeof row> => row !== null).map((row) => [row.testId, row]));
  const tests = page.map((test) => ({
    id: test.id, name: test.name, examLevel: test.examLevel, duration: test.duration, discribe: test.discribe,
    is_attempt_many: test.is_attempt_many, questionCount: test._count.question,
    latestAttempt: latest.get(test.id) ?? null,
  }));
  const hasMore = rows.length > PAGE_SIZE;
  return NextResponse.json({ tests, nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null, hasMore });
}
