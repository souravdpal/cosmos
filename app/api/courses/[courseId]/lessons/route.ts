import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function POST(request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const current = await getCurrentTestUser(); if (!current) return NextResponse.json({ message: "Sign in first." }, { status: 401 });
  const { courseId } = await params; let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ message: "Enter a lesson." }, { status: 400 }); }
  const title = body && typeof body === "object" && "title" in body && typeof body.title === "string" ? body.title.trim() : "";
  const content = body && typeof body === "object" && "content" in body && typeof body.content === "string" ? body.content.trim() : "";
  if (!title || title.length > 160 || !content || content.length > 20000) return NextResponse.json({ message: "Lesson title is required; lesson content must be under 20,000 characters." }, { status: 400 });
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { creatorId: true, _count: { select: { lessons: true } } } });
  if (!course || course.creatorId !== current.id) return NextResponse.json({ message: "Only the course creator can add lessons." }, { status: 403 });
  if (course._count.lessons >= 100) return NextResponse.json({ message: "This course has reached its 100 lesson limit." }, { status: 409 });
  const lesson = await prisma.courseLesson.create({ data: { courseId, title, content, position: course._count.lessons + 1 } });
  return NextResponse.json({ lesson: { id: lesson.id, title: lesson.title, content: lesson.content, position: lesson.position } }, { status: 201 });
}
