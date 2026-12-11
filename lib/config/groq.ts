import Groq from "groq-sdk";
import type { ChatCompletionCreateParamsNonStreaming } from "groq-sdk/resources/chat/completions";

type ChatParams = ChatCompletionCreateParamsNonStreaming;

function groqApiKeys() {
  const values = [process.env.GROQ_API_KEY];
  for (let index = 1; index <= 6; index += 1) {
    values.push(process.env[`GROQ_API_KEY_${index}`] ?? process.env[`GROQ_API_KEY${index}`]);
  }
  return [...new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))];
}

function geminiApiKeys() {
  return [...new Set([
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_1,
    ...Array.from({ length: 6 }, (_, index) => process.env[`gem${index + 1}`]),
  ].map((value) => value?.trim()).filter((value): value is string => Boolean(value)))];
}

const retryable = (error: unknown) => {
  if (typeof error !== "object" || error === null || !("status" in error)) return true;
  const status = Number((error as { status?: unknown }).status);
  return status === 408 || status === 409 || status === 429 || status >= 500;
};

async function geminiFallback(params: ChatParams) {
  const keys = geminiApiKeys();
  if (!keys.length) throw new Error("No Gemini fallback keys are configured.");
  let lastError: unknown;
  for (const apiKey of keys) {
    try {
      const contents = await Promise.all(params.messages.filter((message) => message.role !== "system").map(async (message) => ({
        role: message.role === "assistant" ? "model" : "user",
        parts: typeof message.content === "string" ? [{ text: message.content }] : await Promise.all(message.content.map(async (part) => {
          if (part.type === "text") return { text: part.text };
          if (part.type === "image_url") {
            const imageResponse = await fetch(part.image_url.url, { signal: AbortSignal.timeout(20_000) });
            if (!imageResponse.ok) throw new Error("Could not load an image for Gemini fallback.");
            const mimeType = imageResponse.headers.get("content-type")?.split(";")[0] || "image/jpeg";
            return { inlineData: { mimeType, data: Buffer.from(await imageResponse.arrayBuffer()).toString("base64") } };
          }
          return { text: "" };
        })),
      })));
      const system = params.messages.find((message) => message.role === "system")?.content;
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}), contents,
          generationConfig: { temperature: params.temperature, maxOutputTokens: params.max_completion_tokens ?? 1024,
            ...(params.response_format ? { responseMimeType: "application/json" } : {}) } }),
        signal: AbortSignal.timeout(45_000),
      });
      if (!response.ok) {
        const error = new Error(`Gemini request failed (${response.status}).`) as Error & { status: number };
        error.status = response.status;
        throw error;
      }
      const payload = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
      if (!text.trim()) throw new Error("Gemini returned an empty response.");
      return { choices: [{ message: { content: text } }] } as unknown as Awaited<ReturnType<Groq["chat"]["completions"]["create"]>>;
    } catch (error) {
      lastError = error;
      if (!retryable(error)) continue;
    }
  }
  throw lastError;
}

/** Rotate configured Groq keys and fall back to Gemini when Groq is unavailable. */
export async function groqChatCompletion(params: ChatParams) {
  const keys = groqApiKeys();
  let lastError: unknown;
  for (const apiKey of keys) {
    try {
      const client = new Groq({ apiKey, maxRetries: 0, timeout: 30_000 });
      return await client.chat.completions.create(params);
    } catch (error) {
      lastError = error;
      if (!retryable(error)) throw error;
    }
  }
  try {
    return await geminiFallback(params);
  } catch (geminiError) {
    throw lastError ?? geminiError;
  }
}
