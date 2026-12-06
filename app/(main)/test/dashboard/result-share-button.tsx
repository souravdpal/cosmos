"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";

export default function ResultShareButton({ testId, resultId }: { testId: string; resultId: string }) {
  const [message, setMessage] = useState("");
  async function share() {
    const url = `${window.location.origin}/test/student/${encodeURIComponent(testId)}#student-result-${encodeURIComponent(resultId)}`;
    try {
      if (navigator.share) await navigator.share({ title: "My Cosmos result", url });
      else { await navigator.clipboard.writeText(url); setMessage("Link copied"); window.setTimeout(() => setMessage(""), 1800); }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage("Could not share"); window.setTimeout(() => setMessage(""), 1800);
    }
  }
  return <button type="button" onClick={() => void share()} aria-label="Share this result link" className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:text-slate-200"><Share2 size={14}/>{message || "Share result"}</button>;
}
