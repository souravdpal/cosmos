import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

const PAGE_SIZE = 24;

export async function GET(request: Request) {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to view your tests." }, { status: 401 });
  const cursor = new URL(request.url).searchParams.get("cursor");
  const rows = await prisma.test.findMany({
    where: { creator_id: user.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, name: true, examLevel: true, createdAt: true, question: { select: { id: true } }, _count: { select: { result: true } } },
  });
  const hasMore = rows.length > PAGE_SIZE;
  const tests = rows.slice(0, PAGE_SIZE).map((test) => ({
    id: test.id, name: test.name, examLevel: test.examLevel,
    questionCount: test.question.length, submissionCount: test._count.result,
  }));
  return NextResponse.json({ tests, nextCursor: hasMore ? rows[PAGE_SIZE - 1]?.id ?? null : null, hasMore });
}
