type ModerationResult = { flagged?: boolean; categories?: Record<string, boolean> };
import { groqChatCompletion } from "@/lib/config/groq";

/** Moderates the caption and image before any community post is stored. */
export async function moderateCommunityPost(text: string, file?: File) {
  const key = process.env.OPENAI_API_KEY;
  if (!key && file) throw new Error("Image safety review is not configured. Add OPENAI_API_KEY before posting images.");
  if (!key && text) {
    const result = await groqChatCompletion({ model: "openai/gpt-oss-120b", temperature: 0, max_completion_tokens: 8, messages: [
      { role: "system", content: "Classify whether the text contains sexual content, exploitation, threats, targeted harassment, hateful slurs, or instructions for serious harm. Return only SAFE or BLOCK." },
      { role: "user", content: text },
    ] });
    if (result.choices[0]?.message?.content?.trim().toUpperCase().replace(/[^A-Z]/g, "") !== "SAFE") throw new Error("This post was blocked by the community safety check.");
    return;
  }
  const input: unknown[] = [];
  if (text) input.push({ type: "text", text });
  let dataUrl: string | undefined;
  if (file) {
    dataUrl = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
    input.push({ type: "image_url", image_url: { url: dataUrl } });
  }
  const response = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "omni-moderation-latest", input: input.length === 1 && !file ? text : input }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error("The safety check is temporarily unavailable. Please try again.");
  const payload = await response.json() as { results?: ModerationResult[] };
  if (!payload.results?.length) throw new Error("The safety check did not return a result. Please try again.");
  if (payload.results.some((result) => result.flagged)) throw new Error("This post was blocked by the community safety check.");

  if (file && dataUrl) {
    const vision = await groqChatCompletion({
        model: "qwen/qwen3.8-27b", temperature: 0, max_completion_tokens: 120,
        messages: [{ role: "user", content: [
          { type: "text", text: "Classify this proposed image for a study-only social network. Accept only study material such as notes, textbook pages, diagrams, educational questions, solved work, classroom boards, or study-group learning activities. Reject selfies, ordinary personal photos, memes unrelated to learning, ads, and any non-study image. Return exactly JSON: {\"study_related\":true|false,\"reason\":\"short reason\"}." },
          { type: "image_url", image_url: { url: dataUrl } },
        ] }],
    });
    const raw = vision.choices[0]?.message?.content?.trim() ?? "";
    const json = raw.match(/\{[\s\S]*\}/)?.[0];
    let decision: { study_related?: boolean; reason?: string } | null = null;
    try { decision = json ? JSON.parse(json) as { study_related?: boolean; reason?: string } : null; } catch { decision = null; }
    if (decision?.study_related !== true) throw new Error("This image does not appear to be study-related, so it was not posted.");
  }
}
