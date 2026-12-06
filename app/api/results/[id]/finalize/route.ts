import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import { sendFinalizedMarksEmail } from "@/lib/mail";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to finalize marks." }, { status: 401 });
  const { id } = await params;
  const result = await prisma.result.findUnique({
    where: { id },
    include: {
      test: { select: { creator_id: true, name: true, question: { select: { id: true } } } },
      questAnswered: { select: { marksAwarded: true } },
    },
  });
  if (!result) return NextResponse.json({ message: "Submission not found." }, { status: 404 });
  if (result.test.creator_id !== user.id) return NextResponse.json({ message: "You cannot finalize this submission." }, { status: 403 });
  if (result.gradingStatus === "graded") return NextResponse.json({ message: "These marks are already finalized.", alreadyFinalized: true });

  const complete =
    result.questAnswered.length === result.test.question.length &&
    result.questAnswered.every((answer) => answer.marksAwarded !== null);
  if (!complete) return NextResponse.json({ message: "Give every answer a mark before finalizing this submission." }, { status: 422 });

  const marks = result.questAnswered.reduce((total, answer) => total + (answer.marksAwarded ?? 0), 0);
  const updated = await prisma.result.updateMany({
    where: { id: result.id, gradingStatus: { not: "graded" } },
    data: { marks, gradingStatus: "graded" },
  });
  if (updated.count === 0) return NextResponse.json({ message: "These marks have already been finalized." });

  let emailNotification: "sent" | "failed" | "unverified" = "unverified";
  try {
    const student = await User.findOne(
      { username: result.studentId },
      { email: 1, name: 1, emailVerified: 1, isVerfied: 1 },
    ).lean();
    if (student?.email && (student.emailVerified === true || student.isVerfied === true)) {
      await sendFinalizedMarksEmail({ to: student.email, studentName: student.name, testName: result.test.name, marks, maxMarks: result.maxMarks });
      emailNotification = "sent";
    }
  } catch (error) {
    console.error("Finalized result email failed:", error);
    emailNotification = "failed";
  }

  const message = emailNotification === "sent"
    ? "Marks finalized and emailed to the student."
    : emailNotification === "failed"
      ? "Marks finalized, but Gmail could not send the student notification."
      : "Marks finalized. The student does not have a verified email address.";
  return NextResponse.json({ ok: true, message, emailNotification, marks, maxMarks: result.maxMarks });
}
