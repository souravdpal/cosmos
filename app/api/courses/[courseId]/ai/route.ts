import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { askGroqWithSystem } from "@/lib/ai/groqRespone";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function POST(request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const current = await getCurrentTestUser(); if (!current) return NextResponse.json({ message: "Sign in to use the course AI." }, { status: 401 });
  const { courseId } = await params; let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ message: "Tell the course AI what you need." }, { status: 400 }); }
  const prompt = body && typeof body === "object" && "prompt" in body && typeof body.prompt === "string" ? body.prompt.trim() : "";
  const lessonId = body && typeof body === "object" && "lessonId" in body && typeof body.lessonId === "string" ? body.lessonId : "";
  const question = body && typeof body === "object" && "question" in body && typeof body.question === "string" ? body.question.trim() : "";
  const course = await prisma.course.findUnique({ where: { id: courseId }, include: { lessons: true } });
  if (!course) return NextResponse.json({ message: "Course not found." }, { status: 404 });
  const isOwner = course.creatorId === current.id;
  const enrolled = current.username ? await prisma.courseEnrollment.findUnique({ where: { courseId_studentId: { courseId, studentId: current.username } }, select: { studentId: true } }) : null;
  if (!isOwner && !enrolled) return NextResponse.json({ message: "Join this course before using its lesson assistant." }, { status: 403 });
  if (prompt) {
    if (!isOwner) return NextResponse.json({ message: "Only the course creator can generate the course outline." }, { status: 403 });
    if (prompt.length > 2000) return NextResponse.json({ message: "Keep the course prompt under 2,000 characters." }, { status: 400 });
    const result = await askGroqWithSystem("Create a concise course outline for the requested study goal. Return only JSON: {\"lessons\":[{\"title\":\"...\",\"content\":\"...\"}]}. Provide 3 to 8 ordered lessons with clear explanations, examples, and short practice prompts. Do not include markdown fences.", prompt);
    if (!result.success || !result.text) return NextResponse.json({ message: "The course AI is unavailable right now." }, { status: 503 });
    try {
      const raw = result.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
      const parsed = JSON.parse(raw) as { lessons?: Array<{ title?: unknown; content?: unknown }> };
      const lessons = Array.isArray(parsed.lessons) ? parsed.lessons.slice(0, 8).filter((lesson): lesson is { title: string; content: string } => typeof lesson.title === "string" && typeof lesson.content === "string" && Boolean(lesson.title.trim()) && Boolean(lesson.content.trim())) : [];
      if (lessons.length < 3) return NextResponse.json({ message: "The AI returned an incomplete course outline. Try a more specific prompt." }, { status: 502 });
      if (course.lessons.length + lessons.length > 100) return NextResponse.json({ message: "This course has reached its 100 lesson limit." }, { status: 409 });
      const start = course.lessons.length;
      const created = await prisma.$transaction(lessons.map((lesson, index) => prisma.courseLesson.create({ data: { courseId, title: lesson.title.trim().slice(0, 160), content: lesson.content.trim().slice(0, 20000), position: start + index + 1 } })));
      return NextResponse.json({ lessons: created.map((lesson) => ({ id: lesson.id, title: lesson.title, content: lesson.content, position: lesson.position })) }, { status: 201 });
    } catch { return NextResponse.json({ message: "The AI could not format the course outline. Try again." }, { status: 502 }); }
  }
  if (!lessonId || !question || question.length > 1000) return NextResponse.json({ message: "Choose a lesson and ask a question under 1,000 characters." }, { status: 400 });
  const lesson = course.lessons.find((item) => item.id === lessonId);
  if (!lesson) return NextResponse.json({ message: "Lesson not found." }, { status: 404 });
  const result = await askGroqWithSystem("You are a patient course tutor. Explain ideas clearly, use examples, and use LaTeX for mathematical formulas when useful. Base the answer on the lesson, and point out uncertainty rather than inventing details.", `Course: ${course.title}\nLesson: ${lesson.title}\nLesson content:\n${lesson.content}\n\nLearner question: ${question}`);
  if (!result.success || !result.text) return NextResponse.json({ message: "The lesson assistant is unavailable right now." }, { status: 503 });
  return NextResponse.json({ answer: result.text.slice(0, 8000) });
}
