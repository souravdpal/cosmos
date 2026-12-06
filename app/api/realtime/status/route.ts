import { NextResponse } from "next/server";

export async function GET() {
  // Vercel Functions don't host the custom persistent Socket.IO server.
  return NextResponse.json({ socket: process.env.VERCEL !== "1" }, {
    headers: { "Cache-Control": "no-store" },
  });
}
