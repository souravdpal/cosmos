import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import User from "@/lib/db/models/User";
import SocialConnection from "@/lib/db/models/SocialConnection";
import StudyGroup from "@/lib/db/models/StudyGroup";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function GET() {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to view friends." }, { status: 401 });
  await connectDB();
  const edges = await SocialConnection.find({ $or: [{ requesterId: current.id }, { recipientId: current.id }] }).sort({ updatedAt: -1 }).limit(300).lean();
  const ids = [...new Set(edges.map((edge) => String(edge.requesterId) === current.id ? String(edge.recipientId) : String(edge.requesterId)))];
  const people = await User.find({ _id: { $in: ids } }, { _id: 1, name: 1, username: 1 }).lean();
  const byId = new Map(people.map((person) => [String(person._id), person]));
  return NextResponse.json({ connections: edges.map((edge) => {
    const outgoing = String(edge.requesterId) === current.id;
    const otherId = outgoing ? String(edge.recipientId) : String(edge.requesterId);
    const person = byId.get(otherId);
    return { id: String(edge._id), username: person?.username ?? "", name: person?.name ?? "Learner", status: edge.status, direction: edge.status === "accepted" ? "friend" : outgoing ? "outgoing" : "incoming" };
  }) });
}

export async function POST(request: Request) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to add a friend." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Enter a username." }, { status: 400 }); }
  const username = body && typeof body === "object" && "username" in body && typeof body.username === "string" ? body.username.trim().replace(/^@/, "").toLowerCase() : "";
  if (!username) return NextResponse.json({ message: "Enter a username." }, { status: 400 });
  await connectDB();
  const target = await User.findOne({ username }, { _id: 1, discoverable: 1 });
  if (!target) return NextResponse.json({ message: "That learner is not available for friend requests." }, { status: 404 });
  if (String(target._id) === current.id) return NextResponse.json({ message: "You cannot add yourself." }, { status: 400 });
  if (!target.discoverable) {
    const sameGroup = await StudyGroup.exists({ "members.userId": { $all: [current.id, String(target._id)] } });
    if (!sameGroup) return NextResponse.json({ message: "Only learners who are discoverable or share a group with you can receive requests." }, { status: 403 });
  }
  const exists = await SocialConnection.findOne({ $or: [{ requesterId: current.id, recipientId: target._id }, { requesterId: target._id, recipientId: current.id }] });
  if (exists) return NextResponse.json({ message: exists.status === "accepted" ? "You are already friends." : "A friend request already exists." }, { status: 409 });
  await SocialConnection.create({ requesterId: current.id, recipientId: target._id, status: "pending" });
  return NextResponse.json({ ok: true, message: "Friend request sent." }, { status: 201 });
}
