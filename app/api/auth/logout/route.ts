import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { connectDB } from "@/lib/config/mongodb";
import Cookiesdb from "@/lib/db/models/cookiesdb";
import { getRealtimeServer } from "@/lib/realtime/server";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(request.url).origin !== origin) return NextResponse.json({ message: "Request origin could not be verified." }, { status: 403 });
  const jar = await cookies();
  const sessionId = jar.get("__sessionToken")?.value;
  const refreshId = jar.get("__refToken")?.value;
  try {
    if (sessionId || refreshId) {
      await connectDB();
      const session = sessionId ? await Cookiesdb.findOne({ sessionid: sessionId }, { userid: 1 }).lean() : null;
      if (session?.userid) getRealtimeServer()?.in(`user:${String(session.userid)}`).disconnectSockets(true);
      await Cookiesdb.deleteMany({ $or: [{ sessionid: sessionId || "__none__" }, { refid: refreshId || "__none__" }] });
    }
  } catch {
    jar.delete("__sessionToken"); jar.delete("__refToken");
    return NextResponse.json({ message: "Your browser session was cleared, but the server could not revoke it." }, { status: 503 });
  }
  jar.delete("__sessionToken"); jar.delete("__refToken");
  return NextResponse.json({ ok: true });
}
