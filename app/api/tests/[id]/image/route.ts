import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getAccessibleTest, getCurrentTestUser } from "@/lib/tests/access";

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

async function matchesImageType(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (file.type === "image/png") {
    return bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10";
  }
  return (
    file.type === "image/webp" &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  );
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentTestUser();
  if (!user) return NextResponse.json({ message: "Sign in to upload an answer." }, { status: 401 });
  if (!user.username) return NextResponse.json({ message: "Add a username before taking tests." }, { status: 403 });

  const { id } = await params;
  const { test, error } = await getAccessibleTest(id, user.username, user.id);
  if (!test) {
    const status = error === "not_found" ? 404 : error === "forbidden" ? 403 : 410;
    return NextResponse.json(
      { message: error === "expired" ? "This test has expired." : "This test is not available." },
      { status },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ message: "Invalid image upload." }, { status: 400 });
  }
  const file = formData.get("file");
  const questionId = formData.get("questionId");
  if (!(file instanceof File) || typeof questionId !== "string") {
    return NextResponse.json({ message: "Choose an image and a question." }, { status: 400 });
  }

  const question = test.question.find((item) => item.id === questionId);
  if (!question?.requiresImage) {
    return NextResponse.json({ message: "This question does not accept an image." }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json({ message: "Use a JPEG, PNG, or WebP image." }, { status: 415 });
  }
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ message: "Image must be between 1 byte and 8 MB." }, { status: 413 });
  }
  if (!(await matchesImageType(file))) {
    return NextResponse.json({ message: "The image contents do not match the selected image type." }, { status: 415 });
  }

  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) {
    console.error("IMAGEKIT_PRIVATE_KEY is not configured.");
    return NextResponse.json({ message: "Image upload is not configured." }, { status: 503 });
  }

  const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 100) || "answer-image";
  const imageKitForm = new FormData();
  imageKitForm.set("file", file, safeName);
  imageKitForm.set("fileName", `${randomUUID()}-${safeName}`);
  imageKitForm.set("folder", `/test-answers/${id}/${user.username}`);

  let response: Response;
  try {
    response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}`,
      },
      body: imageKitForm,
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    console.error("ImageKit upload request failed", error);
    return NextResponse.json({ message: "Image upload failed. Try again." }, { status: 502 });
  }

  if (!response.ok) {
    console.error("ImageKit upload failed with status", response.status);
    return NextResponse.json({ message: "Image upload failed. Try again." }, { status: 502 });
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    console.error("ImageKit upload returned invalid JSON", error);
    return NextResponse.json({ message: "Image upload failed. Try again." }, { status: 502 });
  }
  if (typeof body !== "object" || body === null || !("url" in body) || typeof body.url !== "string") {
    console.error("ImageKit upload returned an invalid response.");
    return NextResponse.json({ message: "Image upload failed. Try again." }, { status: 502 });
  }

  return NextResponse.json({ url: body.url });
}
