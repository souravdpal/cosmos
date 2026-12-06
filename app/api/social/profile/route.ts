import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import User from "@/lib/db/models/User";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function GET() {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to manage your study profile." }, { status: 401 });
  await connectDB();
  const user = await User.findById(current.id).select({ name: 1, username: 1, bio: 1, discoverable: 1, profileImageUrl: 1 }).lean();
  if (!user) return NextResponse.json({ message: "Account not found." }, { status: 404 });
  return NextResponse.json({ name: user.name, username: user.username, bio: user.bio ?? "", discoverable: user.discoverable === true, profileImageUrl: user.profileImageUrl ?? "" });
}

export async function PATCH(request: Request) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to update your study profile." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Enter valid profile settings." }, { status: 400 }); }
  if (typeof body !== "object" || body === null || !("bio" in body) || typeof body.bio !== "string" || !("discoverable" in body) || typeof body.discoverable !== "boolean") {
    return NextResponse.json({ message: "Enter a bio and choose your profile visibility." }, { status: 400 });
  }
  const bio = body.bio.trim();
  if (bio.length > 180) return NextResponse.json({ message: "Your bio must be 180 characters or fewer." }, { status: 400 });
  await connectDB();
  await User.updateOne({ _id: current.id }, { $set: { bio, discoverable: body.discoverable } });
  return NextResponse.json({ ok: true });
}
