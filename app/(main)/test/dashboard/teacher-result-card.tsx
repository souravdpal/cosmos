"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import MathContent from "../[id]/components/math-content";

interface ReviewAnswer {
  id: string;
  questionNumber: number;
  question: string;
  maxMarks: number;
  type: string;
  selectedOptions: string[];
  correctOptions: string[];
  textAnswer: string | null;
  imageUrl: string | null;
  ocrText: string | null;
  marksAwarded: number | null;
  estimatedMarks: number | null;
  confidence: number | null;
  feedback: string | null;
}

interface ReviewResult {
  id: string;
  testName: string;
  studentId: string;
  attempt: number;
  marks: number;
  maxMarks: number;
  estimatedMarks: number | null;
  submittedAt: string;
  finalized: boolean;
  expectedAnswerCount?: number;
  answers: ReviewAnswer[];
}

export default function TeacherResultCard({ result }: { result: ReviewResult }) {
  const router = useRouter();
  const [scores, setScores] = useState<Record<string, string>>(() => Object.fromEntries(result.answers.map((answer) => [answer.id, answer.marksAwarded === null ? "" : String(answer.marksAwarded)])));
  const [feedback, setFeedback] = useState<Record<string, string>>(() => Object.fromEntries(result.answers.map((answer) => [answer.id, answer.feedback ?? ""])));
  const [savedScores, setSavedScores] = useState<Record<string, string>>(() => Object.fromEntries(result.answers.map((answer) => [answer.id, answer.marksAwarded === null ? "" : String(answer.marksAwarded)])));
  const [savedFeedback, setSavedFeedback] = useState<Record<string, string>>(() => Object.fromEntries(result.answers.map((answer) => [answer.id, answer.feedback ?? ""])));
  const [saving, setSaving] = useState<string | null>(null);
  const [finalizing, setFinalizing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const saveGrade = async (answer: ReviewAnswer) => {
    if (scores[answer.id] === "") {
      setError("Enter a mark before saving this answer.");
      return;
    }
    const marksAwarded = Number(scores[answer.id]);
    if (!Number.isInteger(marksAwarded) || marksAwarded < 0 || marksAwarded > answer.maxMarks) {
      setError(`Enter a whole mark from 0 to ${answer.maxMarks}.`);
      return;
    }

    setSaving(answer.id);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/results/${encodeURIComponent(result.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          answerId: answer.id,
          marksAwarded,
          feedback: feedback[answer.id] ?? "",
        }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const reason =
          typeof body === "object" && body !== null && "message" in body && typeof body.message === "string"
            ? body.message
            : `Could not save grade (${response.status}).`;
        throw new Error(reason);
      }
      const successMessage =
        typeof body === "object" && body !== null && "message" in body && typeof body.message === "string"
          ? body.message
          : "Grade saved.";
      setMessage(successMessage);
      setSavedScores((current) => ({ ...current, [answer.id]: String(marksAwarded) }));
      setSavedFeedback((current) => ({ ...current, [answer.id]: (feedback[answer.id] ?? "").trim() }));
      window.setTimeout(() => router.refresh(), 900);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save grade.");
    } finally {
      setSaving(null);
    }
  };

  const finalizeAttempt = async () => {
    if (!window.confirm("Finalize these marks? The result will be published to the student and emailed.")) return;
    setFinalizing(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/results/${encodeURIComponent(result.id)}/finalize`, { method: "POST", credentials: "include" });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const reason = typeof body === "object" && body !== null && "message" in body && typeof body.message === "string" ? body.message : `Could not finalize marks (${response.status}).`;
        throw new Error(reason);
      }
      const successMessage = typeof body === "object" && body !== null && "message" in body && typeof body.message === "string" ? body.message : "Marks finalized.";
      setMessage(successMessage);
      window.setTimeout(() => router.refresh(), 1000);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not finalize marks."); }
    finally { setFinalizing(false); }
  };

  const readyToFinalize = result.answers.length > 0 && (result.expectedAnswerCount === undefined || result.answers.length === result.expectedAnswerCount) && result.answers.every((answer) =>
    scores[answer.id] !== undefined &&
    scores[answer.id] !== "" &&
    scores[answer.id] === savedScores[answer.id] &&
    (feedback[answer.id] ?? "").trim() === savedFeedback[answer.id],
  );

  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-lg font-bold">{result.studentId}</h4>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {result.testName} · Attempt {result.attempt} · Submitted {result.submittedAt}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${result.finalized ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200"}`}>{result.finalized ? "Finalized" : "In review"}</span>
      </header>

      <div className="mt-5 space-y-4">
        {result.answers.map((answer) => (
          <section key={answer.id} className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900 dark:bg-amber-950/30">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Question {answer.questionNumber} · {answer.maxMarks} {answer.maxMarks === 1 ? "mark" : "marks"}</p>
            <div className="mt-2 font-medium"><MathContent text={answer.question} /></div>
            {answer.selectedOptions.length > 0 && <div className="mt-3 rounded-xl bg-white p-3 text-sm dark:bg-slate-900"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Student selected</p><ul className="mt-1 list-disc space-y-1 pl-5">{answer.selectedOptions.map((option, index) => <li key={index}><MathContent text={option} /></li>)}</ul></div>}
            {answer.correctOptions.length > 0 && <div className="mt-2 rounded-xl bg-emerald-50 p-3 text-sm dark:bg-emerald-950/40"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Correct answer</p><ul className="mt-1 list-disc space-y-1 pl-5">{answer.correctOptions.map((option, index) => <li key={index}><MathContent text={option} /></li>)}</ul></div>}
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
              {answer.textAnswer || "No typed answer supplied."}
            </p>
            {answer.imageUrl && (
              <a href={answer.imageUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block">
                <img src={answer.imageUrl} alt="Student answer" className="max-h-64 rounded-lg border border-slate-200 object-contain dark:border-slate-700" />
              </a>
            )}
            {answer.ocrText && (
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-medium">OCR transcription</summary>
                <p className="mt-2 whitespace-pre-wrap text-slate-600 dark:text-slate-400">{answer.ocrText}</p>
              </details>
            )}
            <p className="mt-3 text-sm text-indigo-700 dark:text-indigo-300">
              AI estimate: {answer.estimatedMarks === null ? "Unavailable" : `${answer.estimatedMarks} / ${answer.maxMarks}`}
              {answer.confidence !== null && ` · ${Math.round(answer.confidence * 100)}% confidence`}
            </p>
            {answer.feedback && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{answer.feedback}</p>}

            <div className="mt-4 grid gap-3 sm:grid-cols-[140px_1fr]">
              <label className="text-sm font-medium">
                Official mark
                <input
                  type="number"
                  min={0}
                  max={answer.maxMarks}
                  step={1}
                  value={scores[answer.id] ?? ""}
                  onChange={(event) => setScores((current) => ({ ...current, [answer.id]: event.target.value }))}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </label>
              <label className="text-sm font-medium">
                Teacher feedback
                <textarea
                  rows={2}
                  maxLength={1200}
                  value={feedback[answer.id] ?? ""}
                  onChange={(event) => setFeedback((current) => ({ ...current, [answer.id]: event.target.value }))}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  placeholder="Optional feedback"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => void saveGrade(answer)}
              disabled={saving !== null}
              className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving === answer.id ? "Saving…" : result.finalized ? "Save correction & reopen review" : "Save official mark"}
            </button>
          </section>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
        <p className="text-sm font-semibold">Current total: {result.marks} / {result.maxMarks}</p>
        {result.finalized ? <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">Published to student</p> : <button type="button" onClick={() => void finalizeAttempt()} disabled={!readyToFinalize || finalizing || saving !== null} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45">{finalizing ? "Finalizing…" : "Finalize marks & email student"}</button>}
      </div>
      {message && <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-300" role="status">{message}</p>}
      {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
    </article>
  );
}
