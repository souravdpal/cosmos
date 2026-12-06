import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function POST(_request: Request, { params }: { params: Promise<{ courseId: string }> }) {
  const current = await getCurrentTestUser();
  if (!current?.username) return NextResponse.json({ message: "Sign in with a username to join a course." }, { status: 401 });
  const { courseId } = await params;
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true, published: true } });
  if (!course?.published) return NextResponse.json({ message: "This course is not available to join." }, { status: 404 });
  await prisma.courseEnrollment.upsert({ where: { courseId_studentId: { courseId, studentId: current.username } }, create: { courseId, studentId: current.username }, update: {} });
  return NextResponse.json({ ok: true });
}
