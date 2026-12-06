import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function GET(_request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to open this course." }, { status: 401 });
  const { courseId } = await params;
  const course = await prisma.course.findUnique({ where: { id: courseId }, include: { lessons: { orderBy: { position: "asc" }, take: 100 }, tests: { orderBy: { createdAt: "desc" }, select: { id: true, name: true, examLevel: true, createdAt: true } } } });
  if (!course) return NextResponse.json({ message: "Course not found." }, { status: 404 });
  const isOwner = course.creatorId === current.id;
  const enrollment = current.username ? await prisma.courseEnrollment.findUnique({ where: { courseId_studentId: { courseId, studentId: current.username } }, select: { studentId: true } }) : null;
  const enrolled = Boolean(enrollment);
  if (!isOwner && !enrolled && !course.published) return NextResponse.json({ message: "This course is not published yet." }, { status: 404 });
  const author = await (await import("@/lib/db/models/User")).default.findById(course.creatorId, { name: 1, username: 1 }).lean();
  return NextResponse.json({ course: { id: course.id, title: course.title, description: course.description, creatorId: course.creatorId, creatorName: author?.name ?? "Course creator", creatorUsername: author?.username ?? null, published: course.published, isOwner, enrolled, lessons: course.lessons.map((lesson) => ({ id: lesson.id, title: lesson.title, content: isOwner || enrolled ? lesson.content : "", position: lesson.position })), tests: isOwner || enrolled ? course.tests.map((test) => ({ id: test.id, name: test.name, examLevel: test.examLevel })) : [] } });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const current = await getCurrentTestUser(); if (!current) return NextResponse.json({ message: "Sign in first." }, { status: 401 });
  const { courseId } = await params; let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ message: "Invalid course update." }, { status: 400 }); }
  const data: { title?: string; description?: string; published?: boolean } = {};
  if (body && typeof body === "object" && "title" in body && typeof body.title === "string") { const title = body.title.trim(); if (!title || title.length > 120) return NextResponse.json({ message: "Course titles must be 1 to 120 characters." }, { status: 400 }); data.title = title; }
  if (body && typeof body === "object" && "description" in body && typeof body.description === "string") { const description = body.description.trim(); if (description.length > 1200) return NextResponse.json({ message: "Course descriptions can be up to 1,200 characters." }, { status: 400 }); data.description = description; }
  if (body && typeof body === "object" && "published" in body && typeof body.published === "boolean") data.published = body.published;
  if (!Object.keys(data).length) return NextResponse.json({ message: "No course changes were provided." }, { status: 400 });
  const updated = await prisma.course.updateMany({ where: { id: courseId, creatorId: current.id }, data });
  if (!updated.count) return NextResponse.json({ message: "Course not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
