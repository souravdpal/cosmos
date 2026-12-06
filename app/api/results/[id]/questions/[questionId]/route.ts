import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; questionId: string }> },
) {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to reply." }, { status: 401 });

  const { id, questionId } = await params;
  const result = await prisma.result.findUnique({
    where: { id },
    select: { id: true, test: { select: { creator_id: true } } },
  });
  if (!result) return NextResponse.json({ message: "Attempt not found." }, { status: 404 });
  if (result.test.creator_id !== user.id) {
    return NextResponse.json({ message: "You cannot reply to this question." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter a valid reply." }, { status: 400 });
  }
  if (
    typeof body !== "object" ||
    body === null ||
    !("reply" in body) ||
    typeof body.reply !== "string"
  ) {
    return NextResponse.json({ message: "Enter a valid reply." }, { status: 400 });
  }

  const reply = body.reply.trim();
  if (!reply || reply.length > 2000) {
    return NextResponse.json({ message: "Reply must be between 1 and 2,000 characters." }, { status: 400 });
  }

  const question = await prisma.studentQuestion.findFirst({
    where: { id: questionId, resultId: result.id },
    select: { id: true },
  });
  if (!question) return NextResponse.json({ message: "Question not found." }, { status: 404 });

  await prisma.studentQuestion.update({
    where: { id: question.id },
    data: { teacherReply: reply, repliedAt: new Date() },
  });
  return NextResponse.json({ ok: true, message: "Reply sent." });
}
