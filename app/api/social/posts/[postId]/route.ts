import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import SocialPost from "@/lib/db/models/SocialPost";
import { getCurrentTestUser } from "@/lib/tests/access";

export async function POST(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to interact with posts." }, { status: 401 });
  const { postId } = await params;
  if (!Types.ObjectId.isValid(postId)) return NextResponse.json({ message: "Post not found." }, { status: 404 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Choose an action." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ message: "Choose an action." }, { status: 400 });
  await connectDB();
  const post = await SocialPost.findById(postId);
  if (!post) return NextResponse.json({ message: "Post not found." }, { status: 404 });
  if ("like" in body && body.like === true) {
    const liked = post.likes.some((id: unknown) => String(id) === current.id);
    if (liked) post.likes.pull(current.id); else post.likes.addToSet(current.id);
    await post.save();
    return NextResponse.json({ liked: !liked, likes: post.likes.length });
  }
  if ("comment" in body && typeof body.comment === "string") {
    const comment = body.comment.trim();
    if (!comment || comment.length > 1200) return NextResponse.json({ message: "Comments must be 1 to 1,200 characters." }, { status: 400 });
    if (post.comments.length >= 200) return NextResponse.json({ message: "This post has reached its comment limit." }, { status: 409 });
    if ("parentCommentId" in body && body.parentCommentId !== null && (typeof body.parentCommentId !== "string" || !Types.ObjectId.isValid(body.parentCommentId))) return NextResponse.json({ message: "Choose a valid comment to reply to." }, { status: 400 });
    const parentCommentId = "parentCommentId" in body && typeof body.parentCommentId === "string" ? body.parentCommentId : null;
    const parent = parentCommentId ? post.comments.id(parentCommentId) : null;
    if (parentCommentId && !parent) return NextResponse.json({ message: "That comment is no longer available." }, { status: 404 });
    post.comments.push({ authorId: current.id, text: comment, parentCommentId, createdAt: new Date() });
    await post.save();
    const added = post.comments.at(-1)!;
    const User = (await import("@/lib/db/models/User")).default;
    const author = await User.findById(current.id, { username: 1 }).lean();
    const parentUser = parent ? await User.findById(parent.authorId, { username: 1 }).lean() : null;
    return NextResponse.json({ ok: true, comment: { id: String(added._id), text: added.text, createdAt: added.createdAt.toISOString(), author: author?.username ?? "learner", replyTo: parentUser?.username ?? null, isMine: true } });
  }
  return NextResponse.json({ message: "Choose like or comment." }, { status: 400 });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to delete your content." }, { status: 401 });
  const { postId } = await params;
  if (!Types.ObjectId.isValid(postId)) return NextResponse.json({ message: "Post not found." }, { status: 404 });
  let body: unknown = {};
  try { body = await request.json(); } catch { /* Empty body deletes the post. */ }
  await connectDB();
  const post = await SocialPost.findById(postId);
  if (!post) return NextResponse.json({ message: "Post not found." }, { status: 404 });

  if (body && typeof body === "object" && "commentId" in body && typeof body.commentId === "string") {
    if (!Types.ObjectId.isValid(body.commentId)) return NextResponse.json({ message: "Comment not found." }, { status: 404 });
    const comment = post.comments.id(body.commentId);
    if (!comment) return NextResponse.json({ message: "Comment not found." }, { status: 404 });
    if (String(comment.authorId) !== current.id) return NextResponse.json({ message: "You can delete only your own comment." }, { status: 403 });
    for (const child of post.comments) if (String(child.parentCommentId) === body.commentId) child.parentCommentId = null;
    post.comments.pull(body.commentId);
    await post.save();
    return NextResponse.json({ ok: true });
  }

  if (String(post.authorId) !== current.id) return NextResponse.json({ message: "You can delete only your own post." }, { status: 403 });
  await post.deleteOne();
  return NextResponse.json({ ok: true });
}
