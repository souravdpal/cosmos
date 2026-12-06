import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import User from "@/lib/db/models/User";
import { getCurrentTestUser } from "@/lib/tests/access";
import { uploadCommunityImage } from "@/lib/social/upload";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

async function hasValidSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.type === "image/png") return [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  return file.type === "image/webp" && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
}

export async function POST(request: Request) {
  const current = await getCurrentTestUser();
  if (!current?.username) return NextResponse.json({ message: "Sign in to update your profile photo." }, { status: 401 });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ message: "Choose a profile photo." }, { status: 400 }); }
  const file = form.get("image");
  if (!(file instanceof File) || !imageTypes.has(file.type) || file.size < 1 || file.size > 5 * 1024 * 1024) return NextResponse.json({ message: "Choose a JPEG, PNG, or WebP image up to 5 MB." }, { status: 415 });
  if (!(await hasValidSignature(file))) return NextResponse.json({ message: "The file contents do not match its image type." }, { status: 415 });
  try {
    const profileImageUrl = await uploadCommunityImage(file, `/profiles/${current.username}`);
    await connectDB();
    await User.updateOne({ _id: current.id }, { $set: { profileImageUrl } });
    return NextResponse.json({ profileImageUrl });
  } catch {
    return NextResponse.json({ message: "Could not save the profile photo. Try again." }, { status: 502 });
  }
}

export async function DELETE() {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to update your profile photo." }, { status: 401 });
  await connectDB();
  await User.updateOne({ _id: current.id }, { $unset: { profileImageUrl: 1 } });
  return NextResponse.json({ ok: true });
}
