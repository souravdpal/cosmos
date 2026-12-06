import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/mongodb";
import User from "@/lib/db/models/User";
import StudyGroup from "@/lib/db/models/StudyGroup";
import SocialConnection from "@/lib/db/models/SocialConnection";
import { getCurrentTestUser } from "@/lib/tests/access";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(request: Request) {
  const current = await getCurrentTestUser();
  if (!current) return NextResponse.json({ message: "Sign in to discover learners." }, { status: 401 });
  await connectDB();
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 50);
  const search = query ? { $or: [{ username: { $regex: escapeRegex(query), $options: "i" } }, { name: { $regex: escapeRegex(query), $options: "i" } }, { bio: { $regex: escapeRegex(query), $options: "i" } }] } : {};
  const [people, edges, groups] = await Promise.all([
    User.find({ discoverable: true, _id: { $ne: current.id }, ...search }, { _id: 1, name: 1, username: 1, bio: 1 }).sort({ username: 1 }).limit(30).lean(),
    SocialConnection.find({ $or: [{ requesterId: current.id }, { recipientId: current.id }] }).select({ requesterId: 1, recipientId: 1, status: 1 }).lean(),
    StudyGroup.find({ "members.userId": current.id }).select({ _id: 1, name: 1, members: 1 }).lean(),
  ]);
  const groupMap = groups.flatMap((group) => group.members.map((member: { userId: unknown }) => [String(member.userId), { id: String(group._id), name: group.name }] as const)).reduce((map, [id, group]) => { const list = map.get(id) ?? []; list.push(group); map.set(id, list); return map; }, new Map<string, Array<{ id: string; name: string }>>());
  const suggestions = people.map((person) => {
    const edge = edges.find((item) => String(item.requesterId) === String(person._id) || String(item.recipientId) === String(person._id));
    return { name: person.name, username: person.username, bio: person.bio ?? "", relationship: edge?.status === "accepted" ? "friend" : edge?.status === "pending" ? "requested" : "stranger", groups: groupMap.get(String(person._id)) ?? [] };
  });
  return NextResponse.json({ people: suggestions });
}
