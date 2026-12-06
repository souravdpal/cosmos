import { connectDB } from "@/lib/config/mongodb";
import StudyGroup from "@/lib/db/models/StudyGroup";

export async function getGroupSharedTestIds(userId: string) {
  await connectDB();
  const ids = await StudyGroup.distinct("sharedTests", { "members.userId": userId });
  return ids.filter((id): id is string => typeof id === "string");
}
