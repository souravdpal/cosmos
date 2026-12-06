"use client";

import { useState, type FormEvent } from "react";

export interface StudentTeacherQuestion {
  id: string;
  question: string;
  teacherReply: string | null;
  createdAt: string;
  repliedAt: string | null;
}

export default function StudentQuestionThread({
  resultId,
  initialQuestions,
}: {
  resultId: string;
  initialQuestions: StudentTeacherQuestion[];
}) {
  const [questions, setQuestions] = useState(initialQuestions);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const submitQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSending(true);
    try {
      const response = await fetch(`/api/results/${encodeURIComponent(resultId)}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ question: draft }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          typeof payload === "object" && payload !== null && "message" in payload && typeof payload.message === "string"
            ? payload.message
            : `Could not send question (${response.status}).`;
        throw new Error(message);
      }
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("id" in payload) ||
        typeof payload.id !== "string" ||
        !("question" in payload) ||
        typeof payload.question !== "string"
      ) {
        throw new Error("The teacher question response was invalid.");
      }
      const questionId = payload.id;
      const questionText = payload.question;
      setQuestions((current) => [
        ...current,
        {
          id: questionId,
          question: questionText,
          teacherReply: null,
          createdAt: new Date().toLocaleString(),
          repliedAt: null,
        },
      ]);
      setDraft("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not send question.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-700">
      <h4 className="font-semibold">Ask your teacher</h4>
      {questions.length > 0 && (
        <ul className="mt-3 space-y-3">
          {questions.map((item) => (
            <li key={item.id} className="rounded-xl bg-white p-3 text-sm dark:bg-slate-950">
              <p className="whitespace-pre-wrap">{item.question}</p>
              <p className="mt-1 text-xs text-slate-500">{item.createdAt}</p>
              {item.teacherReply ? (
                <div className="mt-3 rounded-lg border-l-2 border-indigo-500 bg-indigo-50 p-3 dark:bg-indigo-950/50">
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">Teacher reply</p>
                  <p className="mt-1 whitespace-pre-wrap">{item.teacherReply}</p>
                  {item.repliedAt && <p className="mt-1 text-xs text-slate-500">{item.repliedAt}</p>}
                </div>
              ) : (
                <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">Waiting for your teacher</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="mt-3" onSubmit={submitQuestion}>
        <label className="sr-only" htmlFor={`teacher-question-${resultId}`}>Question for your teacher</label>
        <textarea
          id={`teacher-question-${resultId}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={2000}
          required
          rows={3}
          placeholder="Ask about a question, mark, or feedback…"
          className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        />
        {error && <p className="mt-2 text-sm text-rose-600" role="alert">{error}</p>}
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="mt-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {sending ? "Sending…" : "Send to teacher"}
        </button>
      </form>
    </section>
  );
}
