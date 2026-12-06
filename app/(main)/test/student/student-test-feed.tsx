"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import Mytest from "./components/my-test";
import InfiniteSentinel from "@/app/components/infinite-sentinel";

interface StudentTest {
  id: string; name: string; examLevel: string | null; duration: number | null;
  discribe: string | null; is_attempt_many: boolean; questionCount: number;
  latestAttempt: { id: string; attempt: number; marks: number; maxMarks: number; estimatedMarks: number | null; gradingStatus: string } | null;
}

export default function StudentTestFeed({ initialTests, initialCursor, initialHasMore }: { initialTests: StudentTest[]; initialCursor: string | null; initialHasMore: boolean }) {
  const [tests, setTests] = useState(initialTests);
  const [cursor, setCursor] = useState(initialCursor);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const loadMore = useCallback(async () => {
    if (loading || !hasMore || !cursor) return;
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/student-dashboard/tests?cursor=${encodeURIComponent(cursor)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? "Could not load more tests.");
      setTests((current) => [...current, ...data.tests]); setCursor(data.nextCursor); setHasMore(data.hasMore);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load more tests."); }
    finally { setLoading(false); }
  }, [cursor, hasMore, loading]);

  if (!tests.length) return <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900"><h2 className="text-lg font-semibold">No tests yet</h2><p className="mt-2 text-sm text-slate-500">Tests shared with you will appear here.</p></div>;
  return <>
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {tests.map((test) => <Link key={test.id} href={test.latestAttempt ? `/test/student/${encodeURIComponent(test.id)}` : `/test/${encodeURIComponent(test.id)}`}>
        <Mytest test={test} latestAttempt={test.latestAttempt ? { ...test.latestAttempt, needsReview: test.latestAttempt.gradingStatus !== "graded" } : null} />
      </Link>)}
    </div>
    {error && <p className="mt-4 text-center text-sm text-rose-600" role="alert">{error} <button onClick={() => void loadMore()} className="font-semibold underline">Retry</button></p>}
    <InfiniteSentinel hasMore={hasMore} loading={loading} onLoad={() => void loadMore()} />
  </>;
}
