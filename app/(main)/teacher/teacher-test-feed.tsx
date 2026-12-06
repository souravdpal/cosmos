"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import InfiniteSentinel from "@/app/components/infinite-sentinel";

interface TeacherTest { id: string; name: string; examLevel: string | null; questionCount: number; submissionCount: number }
export default function TeacherTestFeed({ initialTests, initialCursor, initialHasMore }: { initialTests: TeacherTest[]; initialCursor: string | null; initialHasMore: boolean }) {
  const [tests, setTests] = useState(initialTests); const [cursor, setCursor] = useState(initialCursor);
  const [hasMore, setHasMore] = useState(initialHasMore); const [loading, setLoading] = useState(false); const [error, setError] = useState("");
  const loadMore = useCallback(async () => {
    if (loading || !hasMore || !cursor) return;
    setLoading(true); setError("");
    try { const response = await fetch(`/api/teacher-dashboard/tests?cursor=${encodeURIComponent(cursor)}`); const body = await response.json(); if (!response.ok) throw new Error(body.message ?? "Could not load more tests."); setTests((current) => [...current, ...body.tests]); setCursor(body.nextCursor); setHasMore(body.hasMore); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Could not load more tests."); }
    finally { setLoading(false); }
  }, [cursor, hasMore, loading]);
  if (!tests.length) return <div className="mt-5 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900"><h3 className="font-semibold">No tests created yet</h3><p className="mt-1 text-sm text-slate-500">Create a test and share it with your students to start reviewing.</p></div>;
  return <><div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{tests.map((test) => <article key={test.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"><Link href={`/test/dashboard/${encodeURIComponent(test.id)}`} className="group block"><div className="flex items-start justify-between gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">📋</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">{test.submissionCount} submitted</span></div><h3 className="mt-4 text-lg font-bold group-hover:text-indigo-700 dark:group-hover:text-indigo-300">{test.name}</h3>{test.examLevel && <p className="mt-1 text-sm text-slate-500">{test.examLevel}</p>}<div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"><Small label="Submissions" value={test.submissionCount}/><Small label="Questions" value={test.questionCount}/></div><p className="mt-4 text-sm font-semibold text-indigo-700 dark:text-indigo-300">Open student reviews →</p></Link><DeleteTestButton testId={test.id} onDeleted={() => setTests((items) => items.filter((item) => item.id !== test.id))}/></article>)}</div>{error && <p className="mt-3 text-center text-sm text-rose-600" role="alert">{error} <button onClick={() => void loadMore()} className="font-semibold underline">Retry</button></p>}<InfiniteSentinel hasMore={hasMore} loading={loading} onLoad={() => void loadMore()}/></>;
}
function DeleteTestButton({testId,onDeleted}:{testId:string;onDeleted:()=>void}) {
  const [busy,setBusy]=useState(false); const [error,setError]=useState("");
  const remove=async()=>{if(!window.confirm("Permanently delete this test and its submissions?"))return;setBusy(true);setError("");try{const response=await fetch(`/api/tests/${encodeURIComponent(testId)}`,{method:"DELETE"});const body=await response.json();if(!response.ok)throw new Error(body.message??"Could not delete test.");onDeleted();}catch(e){setError(e instanceof Error?e.message:"Could not delete test.");}finally{setBusy(false);}};
  return <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800"><button type="button" disabled={busy} onClick={()=>void remove()} className="min-h-10 rounded-lg px-3 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:hover:bg-rose-950/40">{busy?"Deleting…":"Delete test"}</button>{error&&<p className="mt-1 text-xs text-rose-600">{error}</p>}</div>;
}
function Small({ label, value }: { label: string; value: number }) { return <div><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-lg font-bold">{value}</p></div>; }
