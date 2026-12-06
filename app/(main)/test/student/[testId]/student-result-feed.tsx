"use client";

import { useCallback, useEffect, useState } from "react";
import InfiniteSentinel from "@/app/components/infinite-sentinel";
import StudentResultCard, { type StudentResultView } from "../../dashboard/student-result-card";

export default function StudentResultFeed({ testId, initialResults, initialCursor, initialHasMore }: { testId: string; initialResults: StudentResultView[]; initialCursor: string | null; initialHasMore: boolean }) {
  const [results, setResults] = useState(initialResults);
  const [cursor, setCursor] = useState(initialCursor);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [targetResultId, setTargetResultId] = useState("");
  useEffect(() => { setTargetResultId(window.location.hash.startsWith("#student-result-") ? decodeURIComponent(window.location.hash.slice("#student-result-".length)) : ""); }, []);
  const loadMore = useCallback(async () => {
    if (loading || !hasMore || !cursor) return;
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/student-dashboard/tests/${encodeURIComponent(testId)}/results?cursor=${encodeURIComponent(cursor)}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.message ?? "Could not load more attempts.");
      setResults((current) => [...current, ...body.results]); setCursor(body.nextCursor); setHasMore(body.hasMore);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not load more attempts."); }
    finally { setLoading(false); }
  }, [cursor, hasMore, loading, testId]);
  useEffect(() => {
    if (!targetResultId) return;
    if (results.some((result) => result.id === targetResultId)) {
      window.setTimeout(() => document.getElementById(`student-result-${targetResultId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } else if (hasMore && !loading) void loadMore();
    else if (!hasMore && !loading) setError("This shared result is not available in this account.");
  }, [hasMore, loading, loadMore, results, targetResultId]);
  return <>
    {results.length ? <div className="mt-6 space-y-5">{results.map((result) => <StudentResultCard key={result.id} result={result} classAggregate={null} />)}</div> : <div className="mt-6 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No attempts for this test yet.</div>}
    {error && <p className="mt-3 text-center text-sm text-rose-600" role="alert">{error} <button onClick={() => void loadMore()} className="font-semibold underline">Retry</button></p>}
    <InfiniteSentinel hasMore={hasMore} loading={loading} onLoad={() => void loadMore()} />
  </>;
}
