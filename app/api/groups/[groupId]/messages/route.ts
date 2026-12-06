import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import StudyGroup from "@/lib/db/models/StudyGroup";
import GroupMessage from "@/lib/db/models/GroupMessage";
import { prisma } from "@/lib/config/prisma";
import { getCurrentTestUser } from "@/lib/tests/access";
import { moderateCommunityPost } from "@/lib/social/moderation";
import { uploadCommunityImage } from "@/lib/social/upload";
import { getRealtimeServer } from "@/lib/realtime/server";
import User from "@/lib/db/models/User";

export async function POST(request: Request, { params }: { params: Promise<{ groupId: string }> }) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to message this group." }, { status: 401 });
  const { groupId } = await params;
  if (!Types.ObjectId.isValid(groupId)) return NextResponse.json({ message: "Group not found." }, { status: 404 });
  let rawText = ""; let testId = ""; let file: File | undefined;
  try {
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await request.formData();
      rawText = String(form.get("text") ?? "").trim();
      const image = form.get("image");
      if (image instanceof File && image.size) file = image;
    } else {
      const body: unknown = await request.json();
      rawText = body && typeof body === "object" && "text" in body && typeof body.text === "string" ? body.text.trim() : "";
      testId = body && typeof body === "object" && "testId" in body && typeof body.testId === "string" ? body.testId.trim() : "";
    }
  } catch { return NextResponse.json({ message: "Write a message, attach an image, or share a test." }, { status: 400 }); }
  if (file && (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type) || file.size > 8 * 1024 * 1024)) return NextResponse.json({ message: "Use a JPEG, PNG, or WebP image up to 8 MB." }, { status: 415 });
  if (file && testId) return NextResponse.json({ message: "Share a test and an image in separate messages." }, { status: 400 });
  if (!testId && rawText) testId = rawText.match(/\/test\/([a-z0-9]+)/i)?.[1] ?? "";
  const text = testId ? `Shared a test: /test/${testId}` : rawText || (file ? "Shared a study image." : "");
  if ((!text && !file) || text.length > 2000) return NextResponse.json({ message: "Messages must be 1 to 2,000 characters, or include an image." }, { status: 400 });
  await connectDB();
  const group = await StudyGroup.findOne({ _id: groupId, "members.userId": current.id }, { _id: 1 });
  if (!group) return NextResponse.json({ message: "Group not found." }, { status: 404 });
  let imageUrl: string | null = null;
  if (file) {
    try { await moderateCommunityPost(text, file); imageUrl = await uploadCommunityImage(file, `/groups/${groupId}`); }
    catch (error) { const message = error instanceof Error ? error.message : "Could not share this image."; return NextResponse.json({ message }, { status: /blocked|does not appear/i.test(message) ? 422 : /not configured/i.test(message) ? 503 : 502 }); }
  }
  if (testId) {
    const test = await prisma.test.findUnique({ where: { id: testId }, select: { id: true, creator_id: true, restricted: true, student: { where: { username: current.username ?? "" }, select: { username: true } } } });
    const alreadyShared = test?.restricted && !test.student.length
      ? await StudyGroup.exists({ sharedTests: testId, "members.userId": current.id })
      : false;
    if (!test || (test.creator_id !== current.id && test.restricted && !test.student.length && !alreadyShared)) return NextResponse.json({ message: "You can share only a test you created or can access." }, { status: 403 });
    await StudyGroup.updateOne({ _id: groupId }, { $addToSet: { sharedTests: test.id } });
  }
  const message = await GroupMessage.create({ groupId, senderId: current.id, text, testId: testId || null, imageUrl });
  const sender = await User.findById(current.id, { name: 1 }).lean();
  const payload = { id: String(message._id), text: message.text, testId: message.testId, imageUrl: message.imageUrl, senderId: current.id, senderName: sender?.name ?? current.username ?? "Member", createdAt: message.createdAt.toISOString() };
  getRealtimeServer()?.to(`group:${groupId}`).emit("group:new", payload);
  return NextResponse.json({ ok: true, message: payload }, { status: 201 });
}
