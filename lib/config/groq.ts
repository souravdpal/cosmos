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

/** Retry rate-limited Groq requests with the remaining configured keys. */
export async function groqChatCompletion(params: ChatParams) {
  const keys = groqApiKeys();
  if (!keys.length) throw new Error("Configure GROQ_API_KEY or one of GROQ_API_KEY_1 through GROQ_API_KEY_6.");

  let lastError: unknown;
  for (const apiKey of keys) {
    try {
      const client = new Groq({ apiKey, maxRetries: 0, timeout: 30_000 });
      return await client.chat.completions.create(params);
    } catch (error) {
      lastError = error;
      const status = typeof error === "object" && error !== null && "status" in error
        ? Number((error as { status?: unknown }).status)
        : undefined;
      if (status !== 429) throw error;
    }
  }
  throw lastError;
}
