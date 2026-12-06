import { NextResponse } from "next/server";
import { prisma } from "@/lib/config/prisma";
import User from "@/lib/db/models/User";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function POST(_request: Request, { params }: { params: Promise<{ testId: string }> }) {
  const user = await getCurrentTestUser();
  if (!user?.username) return NextResponse.json({ message: "Sign in with a username first." }, { status: 401 });
  const { testId } = await params;
  const attempt = await prisma.result.findFirst({ where: { testId, studentId: user.username }, select: { id: true } });
  if (!attempt) return NextResponse.json({ message: "No attempt found for this test." }, { status: 404 });
  await User.updateOne({ _id: user.id }, { $addToSet: { hiddenTestIds: testId } });
  return NextResponse.json({ ok: true, message: "Hidden from your dashboards. Your submitted answers and marks remain saved." });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ testId: string }> }) {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to restore a test." }, { status: 401 });
  const { testId } = await params;
  await User.updateOne({ _id: user.id }, { $pull: { hiddenTestIds: testId } });
  return NextResponse.json({ ok: true });
}
