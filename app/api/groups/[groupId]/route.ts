import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import User from "@/lib/db/models/User";
import StudyGroup from "@/lib/db/models/StudyGroup";
import GroupMessage from "@/lib/db/models/GroupMessage";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function GET(_request: Request, { params }: { params: Promise<{ groupId: string }> }) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to open a group." }, { status: 401 });
  const { groupId } = await params;
  if (!Types.ObjectId.isValid(groupId)) return NextResponse.json({ message: "Group not found." }, { status: 404 });
  await connectDB();
  const group = await StudyGroup.findOne({ _id: groupId, "members.userId": current.id }).lean() as { _id: unknown; name: string; description?: string; inviteCode: string; ownerId: unknown; members: Array<{ userId: unknown }> ; sharedTests?: string[] } | null;
  if (!group) return NextResponse.json({ message: "Group not found." }, { status: 404 });
  const memberIds = [...new Set(group.members.map((member) => String(member.userId)))];
  const [people, messages] = await Promise.all([
    User.find({ _id: { $in: memberIds } }, { _id: 1, name: 1, username: 1 }).lean(),
    GroupMessage.find({ groupId }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  const byId = new Map(people.map((person) => [String(person._id), person]));
  const tests = group.sharedTests?.length ? await prisma.test.findMany({ where: { id: { in: group.sharedTests } }, select: { id: true, name: true, examLevel: true, createdAt: true } }) : [];
  return NextResponse.json({
    group: { id: String(group._id), name: group.name, description: group.description ?? "", inviteCode: group.inviteCode, isOwner: String(group.ownerId) === current.id, members: memberIds.map((id) => ({ id, name: byId.get(id)?.name ?? "Learner", username: byId.get(id)?.username ?? "" })) },
    messages: messages.reverse().map((message) => ({ id: String(message._id), text: message.text, testId: message.testId, imageUrl: message.imageUrl ?? null, senderId: String(message.senderId), senderName: byId.get(String(message.senderId))?.name ?? "Member", createdAt: message.createdAt.toISOString() })),
    sharedTests: tests.map((test) => ({ id: test.id, name: test.name, examLevel: test.examLevel, href: `/test/${encodeURIComponent(test.id)}` })),
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ groupId: string }> }) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to update a group." }, { status: 401 });
  const { groupId } = await params; let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Enter a group description." }, { status: 400 }); }
  const description = body && typeof body === "object" && "description" in body && typeof body.description === "string" ? body.description.trim() : null;
  if (description === null || description.length > 500) return NextResponse.json({ message: "Descriptions can be up to 500 characters." }, { status: 400 });
  await connectDB();
  const result = await StudyGroup.updateOne({ _id: groupId, ownerId: current.id }, { $set: { description } });
  if (!result.matchedCount) return NextResponse.json({ message: "Only the organizer can edit this group." }, { status: 403 });
  return NextResponse.json({ ok: true });
}
