// app/api/ai/enhance/route.ts
import { NextResponse } from "next/server";
import type { EnhancePayload } from "@/app/(main)/test/new/components/Api";
import { askGroqWithSystem } from "@/lib/ai/groqRespone";
import {
  MAX_LEN,
  buildEnhanceSystemPrompt,
  buildEnhanceUserMessage,
  isEnhanceField,
  parseEnhanceReply,
} from "@/lib/ai/enhance_prompt";

// The frontend (Api.tsx) treats any non-2xx response as an error and shows `message`,
// so failures must use a real status code, not { ok: false } with status 200.
const fail = (status: number, message: string) => NextResponse.json({ ok: false, message }, { status });

export async function POST(request: Request) {
  try {
    // TODO: check the user is signed in as a tutor, and rate-limit this route (it costs AI credits).
    const body = (await request.json()) as Partial<EnhancePayload>;

    if (!isEnhanceField(body.field)) return fail(400, "Unknown field");
    const field = body.field;

    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return fail(400, "Type something first, then enhance it.");
    if (text.length > MAX_LEN[field] * 2) return fail(413, "That text is too long to enhance.");

    const system = buildEnhanceSystemPrompt(field, body.context);
    const res = await askGroqWithSystem(system, buildEnhanceUserMessage(text));
    if (!res.success) return fail(502, "The AI service is unavailable right now. Please try again.");

    const improved = parseEnhanceReply(res.text, field);
    if (!improved) return fail(502, "The AI gave an unusable answer. Please try again.");

    return NextResponse.json({ ok: true, text: improved });
  } catch (e) {
    console.error("enhance failed", e);
    return fail(500, "Something went wrong on the server.");
  }
}