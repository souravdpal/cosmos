"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export interface TeacherQuestionView {
  id: string;
  resultId: string;
  studentName: string;
  studentUsername: string;
  question: string;
  teacherReply: string | null;
  createdAt: string;
  repliedAt: string | null;
}

export default function TeacherQuestionList({ questions }: { questions: TeacherQuestionView[] }) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const reply = async (item: TeacherQuestionView) => {
    const text = drafts[item.id]?.trim();
    if (!text || busy) return;
    setBusy(item.id);
    setError("");
    try {
      const response = await fetch(
        `/api/results/${encodeURIComponent(item.resultId)}/questions/${encodeURIComponent(item.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ reply: text }),
        },
      );
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          typeof payload === "object" && payload !== null && "message" in payload && typeof payload.message === "string"
            ? payload.message
            : `Could not send reply (${response.status}).`;
        throw new Error(message);
      }
      setDrafts((current) => ({ ...current, [item.id]: "" }));
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not send reply.");
    } finally {
      setBusy(null);
    }
  };

  if (!questions.length) {
    return <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800">No student questions yet.</p>;
  }

  return (
    <div className="mt-4 space-y-3">
      {questions.map((item) => (
        <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold">{item.studentName} <span className="font-normal text-slate-500">@{item.studentUsername}</span></p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6">{item.question}</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">{new Date(item.createdAt).toLocaleString()}</span>
          </div>
          {item.teacherReply && (
            <div className="mt-3 rounded-xl bg-indigo-50 p-3 text-sm dark:bg-indigo-950/50">
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">Your reply</p>
              <p className="mt-1 whitespace-pre-wrap">{item.teacherReply}</p>
              {item.repliedAt && <p className="mt-1 text-xs text-slate-500">{new Date(item.repliedAt).toLocaleString()}</p>}
            </div>
          )}
          <label className="mt-3 block text-sm font-medium">
            {item.teacherReply ? "Update reply" : "Reply to student"}
            <textarea
              value={drafts[item.id] ?? ""}
              onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
              maxLength={2000}
              rows={3}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              placeholder="Write a helpful reply…"
            />
          </label>
          <button
            type="button"
            onClick={() => void reply(item)}
            disabled={busy !== null || !(drafts[item.id] ?? "").trim()}
            className="mt-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy === item.id ? "Sending…" : item.teacherReply ? "Update reply" : "Send reply"}
          </button>
        </article>
      ))}
      {error && <p className="text-sm text-rose-600" role="alert">{error}</p>}
    </div>
  );
}
