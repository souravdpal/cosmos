import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function GET() {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to view courses." }, { status: 401 });
  const courses = await prisma.course.findMany({
    where: { OR: [{ creatorId: current.id }, ...(current.username ? [{ enrollments: { some: { studentId: current.username } } }] : [])] },
    orderBy: { updatedAt: "desc" }, take: 100,
    include: { _count: { select: { lessons: true, tests: true, enrollments: true } } },
  });
  return NextResponse.json({ courses: courses.map((course) => ({ id: course.id, title: course.title, description: course.description, creatorId: course.creatorId, published: course.published, lessonCount: course._count.lessons, testCount: course._count.tests, studentCount: course._count.enrollments })) });
}

export async function POST(request: Request) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to create a course." }, { status: 401 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ message: "Enter a course title." }, { status: 400 }); }
  const title = body && typeof body === "object" && "title" in body && typeof body.title === "string" ? body.title.trim() : "";
  const description = body && typeof body === "object" && "description" in body && typeof body.description === "string" ? body.description.trim() : "";
  if (!title || title.length > 120 || description.length > 1200) return NextResponse.json({ message: "Add a title (up to 120 characters) and a description under 1,200 characters." }, { status: 400 });
  const course = await prisma.course.create({ data: { title, description, creatorId: current.id, published: true } });
  return NextResponse.json({ course: { id: course.id, title: course.title, description: course.description } }, { status: 201 });
}
