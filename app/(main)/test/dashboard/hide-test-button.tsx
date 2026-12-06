"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EyeOff } from "lucide-react";

export default function HideTestButton({ testId }: { testId: string }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const hide = async () => {
    if (!window.confirm("Hide this test from your student dashboards? Your answers and marks will remain saved and you can restore it later.")) return;
    setBusy(true); setError("");
    try { const response = await fetch(`/api/student-dashboard/tests/${encodeURIComponent(testId)}/hide`, { method: "POST" }); const body = await response.json(); if (!response.ok) throw new Error(body.message ?? "Could not hide test."); router.push("/test/dashboard"); router.refresh(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Could not hide test."); setBusy(false); }
  };
  return <span className="inline-flex flex-col items-end"><button type="button" disabled={busy} onClick={() => void hide()} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:border-amber-300 hover:text-amber-800 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"><EyeOff size={14}/>{busy?"Hiding…":"Hide test"}</button>{error&&<span className="mt-1 text-xs text-rose-600" role="alert">{error}</span>}</span>;
}
