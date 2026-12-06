"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, RotateCcw, Send, Sparkles } from "lucide-react";
import AssistantMessage from "./assistant-message";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export default function StudentChatbot({ testId }: { testId?: string } = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const question = draft.trim();
    if (!question || busy) return;

    const nextMessages = [...messages, { role: "user" as const, content: question }];
    setMessages(nextMessages);
    setDraft("");
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/student-dashboard/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ question, history: messages.slice(-8), ...(testId ? { testId } : {}) }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          typeof payload === "object" && payload !== null && "message" in payload && typeof payload.message === "string"
            ? payload.message
            : `Assistant request failed (${response.status}).`;
        throw new Error(message);
      }
      if (typeof payload !== "object" || payload === null || !("answer" in payload) || typeof payload.answer !== "string") {
        throw new Error("The assistant returned an invalid response.");
      }
      const assistantAnswer = payload.answer;
      setMessages((current) => [...current, { role: "assistant", content: assistantAnswer }]);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The assistant is unavailable.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mt-10 w-full max-w-4xl overflow-hidden rounded-[1.75rem] border border-indigo-200/80 bg-white shadow-[0_24px_80px_-40px_rgba(79,70,229,.4)] dark:border-indigo-900/80 dark:bg-slate-900">
      <header className="flex items-center justify-between gap-4 border-b border-slate-100 p-4 dark:border-slate-800 sm:px-6 sm:py-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"><Sparkles size={20} aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">Cosmos AI</p>
            <h2 className="mt-0.5 truncate text-base font-bold sm:text-lg">Your learning coach</h2>
            <p className="hidden text-xs text-slate-500 dark:text-slate-400 sm:block">{testId ? "Grounded only in this test’s results" : "Grounded in your results and feedback"}</p>
          </div>
        </div>
        {messages.length > 0 && <button type="button" onClick={() => { setMessages([]); setError(""); }} className="inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"><RotateCcw size={14} /> New chat</button>}
      </header>
      <div className="max-h-[min(52vh,26rem)] min-h-44 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6" aria-live="polite">
        {messages.length === 0 && (
          <div className="rounded-2xl bg-gradient-to-br from-indigo-50 to-slate-50 p-4 dark:from-indigo-950/50 dark:to-slate-800/70 sm:p-5">
            <div className="flex items-start gap-3 text-sm leading-6 text-slate-700 dark:text-slate-200"><Bot size={19} className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-300" /><p>I can walk through a score, explain teacher feedback, or help you spot a pattern in your recent attempts.</p></div>
            <div className="mt-4 flex flex-wrap gap-2">
              {["Why was my answer marked wrong?", "What should I focus on next?", "Explain my latest result"].map((suggestion) => <button key={suggestion} type="button" onClick={() => setDraft(suggestion)} className="rounded-full border border-indigo-200 bg-white/80 px-3 py-2 text-left text-xs font-medium text-indigo-800 transition hover:border-indigo-400 hover:bg-white dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-200">{suggestion}</button>)}
            </div>
          </div>
        )}
        {messages.map((message, index) => (
          <div key={`${message.role}-${index}`} className={`flex min-w-0 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`min-w-0 max-w-[96%] rounded-2xl px-4 py-3 text-sm sm:max-w-[88%] ${
              message.role === "user"
                ? "bg-indigo-600 text-white"
                : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
            }`}>
              {message.role === "assistant" ? <AssistantMessage content={message.content} /> : <p className="whitespace-pre-wrap leading-6">{message.content}</p>}
            </div>
          </div>
        ))}
        {busy && <div className="flex items-center gap-2 text-sm text-slate-500" role="status"><span className="size-2 animate-pulse rounded-full bg-indigo-500" />Looking at your progress…</div>}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-950/40 sm:p-4">
        <label className="sr-only" htmlFor="student-dashboard-question">Ask about your dashboard</label>
        <input
          id="student-dashboard-question"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={1200}
          placeholder="Ask about your results…"
          className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          aria-label="Send question"
          className="grid size-12 shrink-0 place-items-center rounded-2xl bg-indigo-600 text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Send size={17} />
        </button>
      </form>
      {error && <p className="px-5 pb-4 text-sm text-rose-600 dark:text-rose-400" role="alert">{error}</p>}
    </section>
  );
}
