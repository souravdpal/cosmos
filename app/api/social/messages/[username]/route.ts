import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import User from "@/lib/db/models/User";
import DirectMessage from "@/lib/db/models/DirectMessage";
import SocialConnection from "@/lib/db/models/SocialConnection";
import { getCurrentTestUser } from "@/lib/tests/access";
import { getRealtimeServer } from "@/lib/realtime/server";

async function getPeer(username: string, currentId: string) {
  const peer = await User.findOne({ username: username.toLowerCase() }, { _id: 1, username: 1, name: 1 }).lean();
  if (!peer || String(peer._id) === currentId) return null;
  const edge = await SocialConnection.findOne({ status: "accepted", $or: [{ requesterId: currentId, recipientId: peer._id }, { requesterId: peer._id, recipientId: currentId }] }).select({ _id: 1 }).lean();
  return edge ? peer : null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ username: string }> }) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to read messages." }, { status: 401 });
  await connectDB();
  const { username } = await params; const peer = await getPeer(username, current.id);
  if (!peer) return NextResponse.json({ message: "Messages are available between friends only." }, { status: 403 });
  const rows = await DirectMessage.find({ $or: [{ senderId: current.id, recipientId: peer._id }, { senderId: peer._id, recipientId: current.id }] }).sort({ createdAt: -1 }).limit(50).lean();
  return NextResponse.json({ peer: { username: peer.username, name: peer.name }, messages: rows.reverse().map((message) => ({ id: String(message._id), text: message.text, sentByMe: String(message.senderId) === current.id, createdAt: message.createdAt.toISOString() })) });
}

export async function POST(request: Request, { params }: { params: Promise<{ username: string }> }) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to send messages." }, { status: 401 });
  let body: unknown; try { body = await request.json(); } catch { return NextResponse.json({ message: "Write a message first." }, { status: 400 }); }
  const text = body && typeof body === "object" && "text" in body && typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 2000) return NextResponse.json({ message: "Messages must be 1 to 2,000 characters." }, { status: 400 });
  await connectDB();
  const { username } = await params; const peer = await getPeer(username, current.id);
  if (!peer) return NextResponse.json({ message: "Messages are available between friends only." }, { status: 403 });
  const message = await DirectMessage.create({ senderId: current.id, recipientId: peer._id, text });
  const sentAt = message.createdAt.toISOString();
  getRealtimeServer()?.to(`user:${current.id}`).emit("dm:new", { id: String(message._id), text, sentByMe: true, peerUsername: peer.username, createdAt: sentAt });
  getRealtimeServer()?.to(`user:${String(peer._id)}`).emit("dm:new", { id: String(message._id), text, sentByMe: false, peerUsername: current.username, createdAt: sentAt });
  return NextResponse.json({ message: { id: String(message._id), text, sentByMe: true, createdAt: sentAt } }, { status: 201 });
}
