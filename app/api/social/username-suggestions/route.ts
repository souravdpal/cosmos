import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import User from "@/lib/db/models/User";
import StudyGroup from "@/lib/db/models/StudyGroup";
import SocialConnection from "@/lib/db/models/SocialConnection";
import { getCurrentTestUser } from "@/lib/tests/access";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export async function GET(request: Request) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to search for students." }, { status: 401 });
  await connectDB();
  const term = new URL(request.url).searchParams.get("q")?.trim().replace(/^@/, "").slice(0, 32) ?? "";
  if (term.length < 1) return NextResponse.json({ suggestions: [] });
  const [connections, groups] = await Promise.all([
    SocialConnection.find({ $or: [{ requesterId: current.id }, { recipientId: current.id }] }).select({ requesterId: 1, recipientId: 1, status: 1 }).lean(),
    StudyGroup.find({ "members.userId": current.id }).select({ _id: 1, name: 1, members: 1 }).lean(),
  ]);
  const knownIds = [...new Set([
    ...connections.map((edge) => String(edge.requesterId) === current.id ? String(edge.recipientId) : String(edge.requesterId)),
    ...groups.flatMap((group) => group.members.map((member: { userId: unknown }) => String(member.userId))),
  ].filter((id) => id !== current.id))];
  const people = await User.find({ username: { $regex: `^${escapeRegex(term)}`, $options: "i" }, _id: { $ne: current.id }, $or: [{ discoverable: true }, { _id: { $in: knownIds } }] }, { _id: 1, name: 1, username: 1 }).sort({ username: 1 }).limit(12).lean();
  const relatedGroups = groups.flatMap((group) => group.members.map((member: { userId: unknown }) => [String(member.userId), { id: String(group._id), name: group.name }] as const)).reduce((map, [id, group]) => { const values = map.get(id) ?? []; values.push(group); map.set(id, values); return map; }, new Map<string, Array<{ id: string; name: string }>>());
  const suggestions = people.map((person) => {
    const connection = connections.find((edge) => String(edge.requesterId) === String(person._id) || String(edge.recipientId) === String(person._id));
    const accepted = connection?.status === "accepted";
    const pending = connection?.status === "pending";
    return { name: person.name, username: person.username, relationship: accepted ? "friend" : pending ? "requested" : "stranger", groups: relatedGroups.get(String(person._id)) ?? [] };
  });
  return NextResponse.json({ suggestions });
}
