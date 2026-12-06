import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentTestUser(); if (!user) return NextResponse.json({ message: "Sign in first." }, { status: 401 });
  const { id } = await params; let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ message: "Invalid task update." }, { status: 400 }); }
  const data: { title?: string; dueDate?: string | null; completed?: boolean } = {};
  if (body && typeof body === "object" && "done" in body && typeof body.done === "boolean") data.completed = body.done;
  if (body && typeof body === "object" && "title" in body && typeof body.title === "string") { const title = body.title.trim(); if (!title || title.length > 120) return NextResponse.json({ message: "Tasks must be 1 to 120 characters." }, { status: 400 }); data.title = title; }
  if (body && typeof body === "object" && "due" in body && typeof body.due === "string") { if (body.due && !/^\d{4}-\d{2}-\d{2}$/.test(body.due)) return NextResponse.json({ message: "Choose a valid due date." }, { status: 400 }); data.dueDate = body.due || null; }
  if (!Object.keys(data).length) return NextResponse.json({ message: "No valid task changes were supplied." }, { status: 400 });
  const result = await prisma.studyTodo.updateMany({ where: { id, ownerId: user.id }, data });
  if (!result.count) return NextResponse.json({ message: "Task not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentTestUser(); if (!user) return NextResponse.json({ message: "Sign in first." }, { status: 401 });
  const { id } = await params; const result = await prisma.studyTodo.deleteMany({ where: { id, ownerId: user.id } });
  if (!result.count) return NextResponse.json({ message: "Task not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
