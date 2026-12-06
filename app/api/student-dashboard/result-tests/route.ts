import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";
import User from "@/lib/db/models/User";

const PAGE_SIZE = 24;
export async function GET(request: Request) {
  const user = await getCurrentTestUser();
  if (!user?.username) return NextResponse.json({ message: "Sign in with a username to view your results." }, { status: 401 });
  const cursor = new URL(request.url).searchParams.get("cursor");
  const account = await User.findById(user.id).select({ hiddenTestIds: 1 }).lean();
  const hiddenTestIds: string[] = account?.hiddenTestIds ?? [];
  const rows = await prisma.test.findMany({
    where: { id: { notIn: hiddenTestIds }, result: { some: { studentId: user.username } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, name: true, examLevel: true, createdAt: true },
  });
  const page = rows.slice(0, PAGE_SIZE);
  const [countRows, latestRows] = await Promise.all([
    page.length ? prisma.result.groupBy({ by: ["testId"], where: { studentId: user.username, testId: { in: page.map((test) => test.id) } }, _count: { _all: true } }) : Promise.resolve([]),
    Promise.all(page.map((test) => prisma.result.findFirst({ where: { studentId: user.username!, testId: test.id }, orderBy: [{ submittedAt: "desc" }, { id: "desc" }], select: { id: true, testId: true, attempt: true, marks: true, maxMarks: true, gradingStatus: true, submittedAt: true } }))),
  ]);
  const latest = new Map(latestRows.filter((row): row is NonNullable<typeof row> => row !== null).map((row) => [row.testId, row]));
  const counts = new Map(countRows.map((row) => [row.testId, row._count._all]));
  const tests = page.map((test) => ({ ...test, attempts: counts.get(test.id) ?? 0, latestAttempt: latest.get(test.id) ?? null }));
  const hasMore = rows.length > PAGE_SIZE;
  return NextResponse.json({ tests, nextCursor: hasMore ? page.at(-1)?.id ?? null : null, hasMore });
}
