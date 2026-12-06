import argon2 from "argon2";
import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/config/prisma";
import { connectDB } from "@/lib/config/mongodb";
import { getCurrentTestUser } from "@/lib/tests/access";
import User from "@/lib/db/models/User";
import Cookiesdb from "@/lib/db/models/cookiesdb";
import Otp from "@/lib/db/models/Otp";
import SocialPost from "@/lib/db/models/SocialPost";
import SocialConnection from "@/lib/db/models/SocialConnection";
import DirectMessage from "@/lib/db/models/DirectMessage";
import StudyGroup from "@/lib/db/models/StudyGroup";
import GroupMessage from "@/lib/db/models/GroupMessage";
import { getRealtimeServer } from "@/lib/realtime/server";

export async function DELETE(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || new URL(request.url).origin !== origin) return NextResponse.json({ message: "Request origin could not be verified." }, { status: 403 });
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in again to delete your account." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Confirm your password and type DELETE to continue." }, { status: 400 }); }
  const password = body && typeof body === "object" && "password" in body && typeof body.password === "string" ? body.password : "";
  const confirmation = body && typeof body === "object" && "confirmation" in body && typeof body.confirmation === "string" ? body.confirmation : "";
  if (!password || confirmation !== "DELETE") return NextResponse.json({ message: "Enter your password and type DELETE exactly to confirm." }, { status: 400 });

  await connectDB();
  const account = await User.findById(current.id).select({ username: 1, key: 1 }).lean();
  if (!account || !(await argon2.verify(account.key, password))) return NextResponse.json({ message: "The password does not match this account." }, { status: 403 });
  const userId = new Types.ObjectId(current.id);
  const username = account.username;
  const ownedTests = await prisma.test.findMany({ where: { creator_id: current.id }, select: { id: true } });
  const ownedTestIds = ownedTests.map((test) => test.id);

  await prisma.$transaction(async (tx) => {
    await tx.studyTodo.deleteMany({ where: { ownerId: current.id } });
    await tx.result.deleteMany({ where: { OR: [{ studentId: username }, ...(ownedTestIds.length ? [{ testId: { in: ownedTestIds } }] : [])] } });
    await tx.student.deleteMany({ where: { OR: [{ username }, ...(ownedTestIds.length ? [{ testId: { in: ownedTestIds } }] : [])] } });
    if (ownedTestIds.length) await tx.test.deleteMany({ where: { id: { in: ownedTestIds } } });
  });

  const ownedGroups = await StudyGroup.find({ ownerId: userId }, { _id: 1 }).lean();
  const ownedGroupIds = ownedGroups.map((group) => group._id);
  await Promise.all([
    Cookiesdb.deleteMany({ userid: userId }), Otp.deleteMany({ userid: userId }),
    SocialPost.deleteMany({ authorId: userId }),
    SocialPost.updateMany({}, { $pull: { likes: userId, comments: { authorId: userId } } }),
    SocialConnection.deleteMany({ $or: [{ requesterId: userId }, { recipientId: userId }] }),
    DirectMessage.deleteMany({ $or: [{ senderId: userId }, { recipientId: userId }] }),
    GroupMessage.deleteMany({ $or: [{ senderId: userId }, ...(ownedGroupIds.length ? [{ groupId: { $in: ownedGroupIds } }] : [])] }),
    StudyGroup.deleteMany({ ownerId: userId }),
    StudyGroup.updateMany({ "members.userId": userId }, { $pull: { members: { userId } } }),
    ...(ownedTestIds.length ? [StudyGroup.updateMany({ sharedTests: { $in: ownedTestIds } }, { $pull: { sharedTests: { $in: ownedTestIds } } })] : []),
  ]);
  await User.deleteOne({ _id: userId });
  getRealtimeServer()?.in(`user:${current.id}`).disconnectSockets(true);
  const jar = await cookies(); jar.delete("__sessionToken"); jar.delete("__refToken");
  return NextResponse.json({ ok: true });
}
