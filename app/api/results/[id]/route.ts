import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to grade answers." }, { status: 401 });

  const { id } = await params;
  const result = await prisma.result.findUnique({
    where: { id },
    include: {
      test: { select: { creator_id: true, name: true, question: { select: { id: true } } } },
      questAnswered: { include: { question: { select: { mark: true } } } },
    },
  });
  if (!result) return NextResponse.json({ message: "Result not found." }, { status: 404 });
  if (result.test.creator_id !== user.id) {
    return NextResponse.json({ message: "You cannot grade this result." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON request." }, { status: 400 });
  }
  if (
    !isRecord(body) ||
    typeof body.answerId !== "string" ||
    typeof body.marksAwarded !== "number" ||
    !Number.isInteger(body.marksAwarded) ||
    typeof body.feedback !== "string" ||
    body.feedback.length > 1200
  ) {
    return NextResponse.json({ message: "A valid mark and feedback are required." }, { status: 400 });
  }

  const answerId = body.answerId;
  const marksAwarded = body.marksAwarded;
  const teacherFeedback = body.feedback;
  const answer = result.questAnswered.find((item) => item.id === answerId);
  if (!answer) return NextResponse.json({ message: "Answer not found." }, { status: 404 });
  if (marksAwarded < 0 || marksAwarded > answer.question.mark) {
    return NextResponse.json(
      { message: `Marks must be between 0 and ${answer.question.mark}.` },
      { status: 422 },
    );
  }

  const grading = await prisma.$transaction(async (transaction) => {
    await transaction.questAnswered.update({
      where: { id: answer.id },
      data: {
        marksAwarded,
        feedback: teacherFeedback.trim() || null,
        gradingStatus: "teacher_graded",
      },
    });

    const updatedAnswers = await transaction.questAnswered.findMany({
      where: { resultId: result.id },
      select: { marksAwarded: true },
    });
    const pending =
      updatedAnswers.length !== result.test.question.length ||
      updatedAnswers.some((item) => item.marksAwarded === null);
    const officialMarks = updatedAnswers.reduce(
      (total, item) => total + (item.marksAwarded ?? 0),
      0,
    );

    await transaction.result.update({
      where: { id: result.id },
      data: {
        marks: officialMarks,
        // Saving individual marks never publishes a result. The teacher must
        // explicitly finalize the complete attempt in the review card.
        gradingStatus: "needs_review",
      },
    });

    return { pending, officialMarks };
  });

  return NextResponse.json({
    ok: true,
    message: grading.pending ? "Mark saved. More answers still need marks." : "Mark saved. Review the attempt, then finalize it to publish the result.",
    readyToFinalize: !grading.pending,
    marks: grading.officialMarks,
  });
}
