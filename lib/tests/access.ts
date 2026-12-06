import { validate_session } from "@/lib/cookies/cookies";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import { connectDB } from "@/lib/config/mongodb";
import StudyGroup from "@/lib/db/models/StudyGroup";

export async function getCurrentTestUser() {
  const session = await validate_session();
  if (!session.ok || !session.id) return null;

  const id = String(session.id);
  if (!id || id === "[object Object]") return null;

  const user = await User.findById(id).select({ username: 1 }).lean();
  return {
    id,
    username: typeof user?.username === "string" ? user.username : null,
  };
}

export async function getAccessibleTest(testId: string, username: string | null, userId?: string) {
  const test = await prisma.test.findUnique({
    where: { id: testId },
    include: {
      student: { select: { username: true } },
      question: {
        orderBy: { sno: "asc" },
        include: { options: true },
      },
    },
  });

  if (!test) return { test: null, error: "not_found" as const };
  if (test.expiresAt && test.expiresAt.getTime() <= Date.now()) {
    return { test: null, error: "expired" as const };
  }
  if (
    test.restricted &&
    (!username || !test.student.some((student) => student.username === username))
  ) {
    const courseAccess = test.courseId && username
      ? await prisma.courseEnrollment.findUnique({ where: { courseId_studentId: { courseId: test.courseId, studentId: username } }, select: { studentId: true } })
      : null;
    if (courseAccess) return { test, error: null };
    if (!userId) return { test: null, error: "forbidden" as const };
    await connectDB();
    const groupAccess = await StudyGroup.exists({ sharedTests: testId, "members.userId": userId });
    if (!groupAccess) return { test: null, error: "forbidden" as const };
  }

  return { test, error: null };
}
