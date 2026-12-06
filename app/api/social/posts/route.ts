import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import User from "@/lib/db/models/User";
import SocialPost from "@/lib/db/models/SocialPost";
import { getCurrentTestUser } from "@/lib/tests/access";
import { moderateCommunityPost } from "@/lib/social/moderation";
import { groqChatCompletion } from "@/lib/config/groq";

const PAGE_SIZE = 20;
const MAX_FILE_SIZE = 8 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function hasValidSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.type === "image/png") return bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10";
  return file.type === "image/webp" && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
}

async function uploadImage(file: File, username: string) {
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) throw new Error("Image uploads are not configured. Add IMAGEKIT_PRIVATE_KEY.");
  const form = new FormData();
  form.set("file", file, `${randomUUID()}.${TYPES[file.type]}`);
  form.set("fileName", `${randomUUID()}.${TYPES[file.type]}`);
  form.set("folder", `/social/${username}`);
  const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", { method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${privateKey}:`).toString("base64")}` }, body: form, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error("The image could not be uploaded. Please try again.");
  const body = await response.json() as { url?: string };
  if (!body.url) throw new Error("The image service returned an invalid response.");
  return body.url;
}

export async function GET(request: Request) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to view the study feed." }, { status: 401 });
  await connectDB();
  const cursor = new URL(request.url).searchParams.get("cursor");
  if (cursor && !Types.ObjectId.isValid(cursor)) return NextResponse.json({ message: "Invalid feed cursor." }, { status: 400 });
  const query = cursor ? { _id: { $lt: new Types.ObjectId(cursor) } } : {};
  const rows = await SocialPost.find(query).sort({ _id: -1 }).limit(PAGE_SIZE + 1).lean();
  const page = rows.slice(0, PAGE_SIZE);
  const authorIds = [...new Set(page.flatMap((post) => [String(post.authorId), ...post.comments.slice(-8).flatMap((comment: { authorId: unknown; parentCommentId?: unknown }) => [String(comment.authorId), ...(comment.parentCommentId ? [String(post.comments.find((item: { _id: unknown }) => String(item._id) === String(comment.parentCommentId))?.authorId ?? "")] : [])])]))];
  const authors = await User.find({ _id: { $in: authorIds } }, { _id: 1, name: 1, username: 1, profileImageUrl: 1 }).lean();
  const byId = new Map(authors.map((author) => [String(author._id), author]));
  return NextResponse.json({ posts: page.map((post) => ({
    id: String(post._id), text: post.text, imageUrl: post.imageUrl, aiSummary: post.aiSummary ?? "", createdAt: post.createdAt.toISOString(),
    likes: post.likes.length, likedByMe: post.likes.some((id: unknown) => String(id) === current.id), commentCount: post.comments.length,
    comments: post.comments.slice(-8).map((comment: { _id: unknown; text: string; createdAt: Date; authorId: unknown; parentCommentId?: unknown }) => ({ id: String(comment._id), text: comment.text, createdAt: comment.createdAt.toISOString(), author: byId.get(String(comment.authorId))?.username ?? "learner", isMine: String(comment.authorId) === current.id, replyTo: comment.parentCommentId ? byId.get(String(post.comments.find((item: { _id: unknown }) => String(item._id) === String(comment.parentCommentId))?.authorId))?.username ?? null : null })),
    isMine: String(post.authorId) === current.id,
    author: { name: byId.get(String(post.authorId))?.name ?? "Learner", username: byId.get(String(post.authorId))?.username ?? "learner", profileImageUrl: byId.get(String(post.authorId))?.profileImageUrl ?? null },
  })), nextCursor: rows.length > PAGE_SIZE ? String(page.at(-1)?._id ?? "") : null, hasMore: rows.length > PAGE_SIZE });
}

export async function POST(request: Request) {
  const current = await getCurrentTestUser();
  if (!current?.username) return NextResponse.json({ message: "Sign in with a username to post." }, { status: 401 });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ message: "Choose a post and try again." }, { status: 400 }); }
  const text = String(form.get("text") ?? "").trim().slice(0, 2000);
  const uploaded = form.get("image");
  const file = uploaded instanceof File && uploaded.size ? uploaded : undefined;
  if (!text && !file) return NextResponse.json({ message: "Write a post or attach a study image." }, { status: 400 });
  if (uploaded && !(uploaded instanceof File)) return NextResponse.json({ message: "Choose a valid image file." }, { status: 400 });
  if (file && (!(file.type in TYPES) || file.size > MAX_FILE_SIZE || file.size === 0)) return NextResponse.json({ message: "Use a JPEG, PNG, or WebP image up to 8 MB." }, { status: 415 });
  if (file && !(await hasValidSignature(file))) return NextResponse.json({ message: "The image contents do not match the selected image type." }, { status: 415 });
  try {
    await moderateCommunityPost(text, file);
    const imageUrl = file ? await uploadImage(file, current.username) : null;
    let aiSummary = "";
    try {
      const summaryPrompt = `You are the study assistant in a learning community. If the post asks a question, give a short accurate answer with a brief explanation (up to 70 words). If it is a note or update, give a useful one-sentence summary (under 35 words). Use Markdown and LaTeX only when helpful. Avoid guessing if the image or text is unclear. Post: ${text || "(No caption.)"}`;
      const summaryContent = imageUrl ? [{ type: "text" as const, text: summaryPrompt }, { type: "image_url" as const, image_url: { url: imageUrl } }] : summaryPrompt;
      const completion = await groqChatCompletion({ model: imageUrl ? "qwen/qwen3.8-27b" : "openai/gpt-oss-120b", temperature: 0.2, max_completion_tokens: 70, messages: [{ role: "user", content: summaryContent }] });
      aiSummary = completion.choices[0]?.message?.content?.trim().slice(0, 320) ?? "";
    } catch { /* The post is still available if optional AI summaries are offline. */ }
    await connectDB();
    const post = await SocialPost.create({ authorId: current.id, text, imageUrl, aiSummary });
    const author = await User.findById(current.id, { name: 1, username: 1, profileImageUrl: 1 }).lean();
    return NextResponse.json({ post: { id: String(post._id), text: post.text, imageUrl, aiSummary, createdAt: post.createdAt.toISOString(), likes: 0, likedByMe: false, isMine: true, commentCount: 0, comments: [], author: { name: author?.name ?? "Learner", username: author?.username ?? current.username, profileImageUrl: author?.profileImageUrl ?? null } } }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not publish this post.";
    const status = /blocked|does not appear/i.test(message) ? 422 : /not configured/i.test(message) ? 503 : 502;
    return NextResponse.json({ message }, { status });
  }
}
