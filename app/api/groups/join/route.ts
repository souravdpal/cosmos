import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import StudyGroup from "@/lib/db/models/StudyGroup";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function POST(request: Request) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to join a study group." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Enter an invite code." }, { status: 400 }); }
  const inviteCode = typeof body === "object" && body !== null && "inviteCode" in body && typeof body.inviteCode === "string" ? body.inviteCode.trim().toUpperCase() : "";
  if (!/^[A-F0-9]{10}$/.test(inviteCode)) return NextResponse.json({ message: "That invite code doesn't look right." }, { status: 400 });
  await connectDB();
  const group = await StudyGroup.findOneAndUpdate(
    { inviteCode, "members.userId": { $ne: current.id } },
    { $push: { members: { userId: current.id } } },
    { new: true, projection: { name: 1, _id: 1 } },
  );
  if (group) return NextResponse.json({ id: String(group._id), name: group.name });
  const existing = await StudyGroup.findOne({ inviteCode, "members.userId": current.id }, { _id: 1, name: 1 });
  if (existing) return NextResponse.json({ id: String(existing._id), name: existing.name, alreadyMember: true });
  return NextResponse.json({ message: "No study group was found for that invite code." }, { status: 404 });
}
