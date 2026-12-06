"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import InfiniteSentinel from "@/app/components/infinite-sentinel";

export interface SubmissionSummary {
  id: string; studentId: string; studentName: string; attempt: number; marks: number; maxMarks: number;
  estimatedMarks: number | null; gradingStatus: string; pendingCount: number; finalized: boolean; submittedAt: string;
}

export default function SubmissionFeed({ testId, initialSubmissions, initialCursor, initialHasMore }: { testId: string; initialSubmissions: SubmissionSummary[]; initialCursor: string | null; initialHasMore: boolean }) {
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [cursor, setCursor] = useState(initialCursor); const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false); const [error, setError] = useState("");
  const loadMore = useCallback(async () => {
    if (loading || !hasMore || !cursor) return;
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/teacher-dashboard/tests/${encodeURIComponent(testId)}/submissions?cursor=${encodeURIComponent(cursor)}`);
      const body = await response.json(); if (!response.ok) throw new Error(body.message ?? "Could not load submissions.");
      setSubmissions((current) => [...current, ...body.submissions]); setCursor(body.nextCursor); setHasMore(body.hasMore);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not load submissions."); }
    finally { setLoading(false); }
  }, [cursor, hasMore, loading, testId]);
  if (!submissions.length) return <div className="mt-5 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">No students have submitted this test yet.</div>;
  return <>
    <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{submissions.map((item) => <Link key={item.id} href={`/test/dashboard/${encodeURIComponent(testId)}/${encodeURIComponent(item.id)}`} className="group rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700 sm:p-5">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate font-bold group-hover:text-indigo-700 dark:group-hover:text-indigo-300">{item.studentName}</h3><p className="mt-1 truncate text-sm text-slate-500">@{item.studentId}</p></div><span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${item.finalized ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" : "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200"}`}>{item.finalized ? "Finalized" : item.pendingCount ? `${item.pendingCount} to review` : "Ready to finalize"}</span></div>
      <p className="mt-4 text-xs text-slate-500">Attempt {item.attempt} · {new Date(item.submittedAt).toLocaleString()}</p><div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800"><span className="text-sm font-semibold">{item.finalized ? `${item.marks} / ${item.maxMarks}` : "Marks pending"}</span><span className="text-sm font-semibold text-indigo-600 dark:text-indigo-300">Review answers →</span></div>
    </Link>)}</div>
    {error && <p className="mt-3 text-center text-sm text-rose-600" role="alert">{error} <button onClick={() => void loadMore()} className="font-semibold underline">Retry</button></p>}
    <InfiniteSentinel hasMore={hasMore} loading={loading} onLoad={() => void loadMore()} />
  </>;
}
