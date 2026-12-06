import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import SocialConnection from "@/lib/db/models/SocialConnection";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function PATCH(request: Request, { params }: { params: Promise<{ connectionId: string }> }) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to manage friend requests." }, { status: 401 });
  const { connectionId } = await params;
  if (!Types.ObjectId.isValid(connectionId)) return NextResponse.json({ message: "Request not found." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Choose accept or decline." }, { status: 400 }); }
  const action = body && typeof body === "object" && "action" in body ? body.action : "";
  if (action !== "accept" && action !== "decline" && action !== "remove") return NextResponse.json({ message: "Choose accept or decline." }, { status: 400 });
  await connectDB();
  const edge = await SocialConnection.findById(connectionId);
  if (!edge || (String(edge.requesterId) !== current.id && String(edge.recipientId) !== current.id)) return NextResponse.json({ message: "Request not found." }, { status: 404 });
  if (action === "accept") {
    if (String(edge.recipientId) !== current.id || edge.status !== "pending") return NextResponse.json({ message: "Only the recipient can accept a pending request." }, { status: 403 });
    edge.status = "accepted"; await edge.save();
  } else if (action === "decline") {
    if (String(edge.recipientId) !== current.id || edge.status !== "pending") return NextResponse.json({ message: "Only the recipient can decline a pending request." }, { status: 403 });
    await edge.deleteOne();
  } else await edge.deleteOne();
  return NextResponse.json({ ok: true });
}
