import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import User from "@/lib/db/models/User";
import DirectMessage from "@/lib/db/models/DirectMessage";
import SocialConnection from "@/lib/db/models/SocialConnection";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function GET() {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to open messages." }, { status: 401 });
  await connectDB();
  const edges = await SocialConnection.find({ status: "accepted", $or: [{ requesterId: current.id }, { recipientId: current.id }] }).select({ requesterId: 1, recipientId: 1 }).lean();
  const friendIds = edges.map((edge) => String(edge.requesterId) === current.id ? edge.recipientId : edge.requesterId);
  if (!friendIds.length) return NextResponse.json({ conversations: [] });
  const messages = await DirectMessage.find({ $or: [{ senderId: current.id, recipientId: { $in: friendIds } }, { recipientId: current.id, senderId: { $in: friendIds } }] }).sort({ createdAt: -1 }).limit(300).lean();
  const latest = new Map<string, (typeof messages)[number]>();
  for (const message of messages) { const other = String(message.senderId) === current.id ? String(message.recipientId) : String(message.senderId); if (!latest.has(other)) latest.set(other, message); }
  const people = await User.find({ _id: { $in: [...latest.keys()] } }, { _id: 1, username: 1, name: 1 }).lean();
  const byId = new Map(people.map((person) => [String(person._id), person]));
  return NextResponse.json({ conversations: [...latest.entries()].map(([id, message]) => ({ username: byId.get(id)?.username, name: byId.get(id)?.name ?? "Learner", text: message.text, updatedAt: message.createdAt.toISOString() })) });
}
