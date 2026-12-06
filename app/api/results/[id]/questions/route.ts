import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to contact your teacher." }, { status: 401 });
  if (!user.username) return NextResponse.json({ message: "Set a username before contacting your teacher." }, { status: 403 });

  const { id } = await params;
  const result = await prisma.result.findUnique({
    where: { id },
    select: { id: true, studentId: true },
  });
  if (!result || result.studentId !== user.username) {
    return NextResponse.json({ message: "Attempt not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter a valid question." }, { status: 400 });
  }
  if (
    typeof body !== "object" ||
    body === null ||
    !("question" in body) ||
    typeof body.question !== "string"
  ) {
    return NextResponse.json({ message: "Enter a valid question." }, { status: 400 });
  }

  const question = body.question.trim();
  if (!question || question.length > 2000) {
    return NextResponse.json({ message: "Question must be between 1 and 2,000 characters." }, { status: 400 });
  }

  const created = await prisma.studentQuestion.create({
    data: { resultId: result.id, studentId: user.username, question },
    select: { id: true, question: true, createdAt: true, teacherReply: true, repliedAt: true },
  });
  return NextResponse.json(created, { status: 201 });
}
