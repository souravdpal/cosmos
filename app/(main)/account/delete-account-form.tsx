"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Trash2 } from "lucide-react";

export default function DeleteAccountForm() {
  const router = useRouter();
  const [password, setPassword] = useState(""); const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError("");
    if (confirmation !== "DELETE") { setError("Type DELETE exactly to confirm."); return; }
    if (!window.confirm("Permanently delete your account and associated Cosmos data? This cannot be undone.")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/account/delete", { method: "DELETE", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ password, confirmation }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.message ?? "Could not delete your account.");
      if ("indexedDB" in window) await new Promise<void>((resolve) => { const request = indexedDB.deleteDatabase("testmade-study"); request.onsuccess = request.onerror = request.onblocked = () => resolve(); });
      router.replace("/outh/u/login?deleted=1"); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete your account."); setBusy(false); }
  }
  return <details className="rounded-3xl border border-rose-200 bg-white shadow-sm dark:border-rose-900 dark:bg-slate-900"><summary className="cursor-pointer list-none rounded-3xl p-5 sm:p-7"><span className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-200"><AlertTriangle size={19}/></span><span><span className="block font-bold text-rose-800 dark:text-rose-200">Delete account</span><span className="mt-0.5 block text-xs text-slate-500">Open to review the permanent deletion steps.</span></span></span></summary><div className="border-t border-rose-100 px-5 pb-5 pt-4 dark:border-rose-950 sm:px-7 sm:pb-7"><p className="text-sm leading-6 text-slate-600 dark:text-slate-400">This permanently removes your profile, posts, chats, groups you own, study tasks, and tests you created. It also removes the submissions and results attached to those tests, plus your results on other tests. It cannot be undone.</p><form onSubmit={(event)=>void submit(event)} className="mt-5 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Confirm your password<input required type="password" autoComplete="current-password" value={password} onChange={(event)=>setPassword(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"/></label><label className="text-sm font-semibold">Type DELETE to confirm<input required value={confirmation} onChange={(event)=>setConfirmation(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-950"/></label>{error&&<p role="alert" className="text-sm text-rose-700 dark:text-rose-300 sm:col-span-2">{error}</p>}<button disabled={busy||!password||confirmation!=="DELETE"} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2"><Trash2 size={16}/>{busy?"Deleting account…":"Permanently delete account"}</button></form></div></details>;
}
