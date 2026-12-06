import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function GET() {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to view your study tasks." }, { status: 401 });
  const todos = await prisma.studyTodo.findMany({ where: { ownerId: user.id }, orderBy: [{ completed: "asc" }, { createdAt: "desc" }], take: 200 });
  return NextResponse.json({ todos: todos.map((todo) => ({ id: todo.id, title: todo.title, due: todo.dueDate ?? "", done: todo.completed, createdAt: todo.createdAt.getTime() })) });
}

export async function POST(request: Request) {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to save study tasks." }, { status: 401 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ message: "Enter a task." }, { status: 400 }); }
  const title = body && typeof body === "object" && "title" in body && typeof body.title === "string" ? body.title.trim() : "";
  const due = body && typeof body === "object" && "due" in body && typeof body.due === "string" ? body.due : "";
  if (!title || title.length > 120) return NextResponse.json({ message: "Tasks must be 1 to 120 characters." }, { status: 400 });
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return NextResponse.json({ message: "Choose a valid due date." }, { status: 400 });
  const todo = await prisma.studyTodo.create({ data: { ownerId: user.id, title, dueDate: due || null } });
  return NextResponse.json({ todo: { id: todo.id, title: todo.title, due: todo.dueDate ?? "", done: todo.completed, createdAt: todo.createdAt.getTime() } }, { status: 201 });
}
