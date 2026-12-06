"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export default function LogoutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function logout() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("Could not revoke the server session.");
      router.replace("/outh/u/login"); router.refresh();
    } catch {
      setBusy(false);
      setError("Could not sign out. Try again.");
    }
  }
  return <span className="inline-flex flex-col items-start gap-1"><button type="button" onClick={() => void logout()} disabled={busy} className={`${compact ? "w-full justify-center" : ""} inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-rose-950/40`}><LogOut size={16}/>{busy ? "Signing out…" : "Sign out"}</button>{error&&<small role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</small>}</span>;
}
