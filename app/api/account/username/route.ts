import { NextResponse } from "next/server";
import { getCurrentTestUser } from "@/lib/tests/access";
import { normalizeUsername, validateUsername } from "@/lib/Username";
import User from "@/lib/db/models/User";

export async function POST(request: Request) {
  const currentUser = await getCurrentTestUser();
  if (!currentUser) {
    return NextResponse.json({ message: "Sign in to set a username." }, { status: 401 });
  }
  if (currentUser.username) {
    return NextResponse.json({ message: "Your account already has a username." }, { status: 409 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Enter a valid username." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || !("username" in body) || typeof body.username !== "string") {
    return NextResponse.json({ message: "Enter a valid username." }, { status: 400 });
  }

  const username = normalizeUsername(body.username);
  const problem = validateUsername(username);
  if (problem) {
    return NextResponse.json({ message: problem }, { status: 400 });
  }

  try {
    const updated = await User.findOneAndUpdate(
      {
        _id: currentUser.id,
        $or: [{ username: { $exists: false } }, { username: null }, { username: "" }],
      },
      { $set: { username } },
      { returnDocument: "after", runValidators: true, projection: { username: 1 } },
    );
    if (updated) return NextResponse.json({ username: updated.username });

    return NextResponse.json({ message: "Your account already has a username." }, { status: 409 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return NextResponse.json({ message: "That username is already taken." }, { status: 409 });
    }
    console.error("Username update failed:", error);
    return NextResponse.json({ message: "Could not save your username." }, { status: 500 });
  }
}
