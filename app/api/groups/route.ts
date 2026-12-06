import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import StudyGroup from "@/lib/db/models/StudyGroup";
import User from "@/lib/db/models/User";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function GET() {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to view your study groups." }, { status: 401 });
  await connectDB();
  const groups = await StudyGroup.find({ "members.userId": current.id }).sort({ updatedAt: -1 }).limit(100).lean() as Array<{
    _id: unknown;
    name: string;
    inviteCode: string;
    ownerId: unknown;
    members: Array<{ userId: unknown }>;
    createdAt: Date;
  }>;
  const userIds = [...new Set(groups.flatMap((group) => [String(group.ownerId), ...group.members.map((member) => String(member.userId))]))];
  const people = await User.find({ _id: { $in: userIds } }, { _id: 1, name: 1, username: 1 }).lean();
  const byId = new Map(people.map((person) => [String(person._id), { name: person.name, username: person.username }]));
  return NextResponse.json({ groups: groups.map((group) => ({
    id: String(group._id),
    name: group.name,
    inviteCode: group.inviteCode,
    isOwner: String(group.ownerId) === current.id,
    members: group.members.map((member) => ({ id: String(member.userId), ...byId.get(String(member.userId)) })),
    createdAt: group.createdAt.toISOString(),
  })) });
}

export async function POST(request: Request) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to create a study group." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Enter a group name." }, { status: 400 }); }
  const name = typeof body === "object" && body !== null && "name" in body && typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 3 || name.length > 60) return NextResponse.json({ message: "Group names must be 3 to 60 characters." }, { status: 400 });
  await connectDB();
  const group = await StudyGroup.create({ name, ownerId: current.id, inviteCode: randomBytes(5).toString("hex").toUpperCase(), members: [{ userId: current.id }] });
  return NextResponse.json({ id: String(group._id), name: group.name }, { status: 201 });
}
