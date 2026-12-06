"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Check, Copy, Crown, Link2, Plus, UsersRound } from "lucide-react";

type Group = { id: string; name: string; inviteCode: string; isOwner: boolean; createdAt: string; members: { id: string; name?: string; username?: string }[] };

export default function GroupsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [name, setName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState("");

  const load = useCallback(async () => {
    const response = await fetch("/api/groups", { credentials: "include" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message ?? "Could not load study groups.");
    setGroups(data.groups ?? []);
  }, []);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("invite");
    if (code) setInviteCode(code.toUpperCase());
    load().catch((failure) => setError(failure instanceof Error ? failure.message : "Could not load study groups."));
  }, [load]);

  const submit = async (event: FormEvent<HTMLFormElement>, kind: "create" | "join") => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(kind === "create" ? "/api/groups" : "/api/groups/join", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(kind === "create" ? { name } : { inviteCode }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message ?? "Could not update study group.");
      if (kind === "create") setName(""); else { setInviteCode(""); setNotice(data.alreadyMember ? `You’re already in ${data.name}.` : `You joined ${data.name}.`); }
      await load();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not update study group."); }
    finally { setBusy(false); }
  };

  const copyInvite = async (group: Group) => {
    try {
      const url = `${window.location.origin}/group?invite=${group.inviteCode}`;
      await navigator.clipboard.writeText(url);
      setCopied(group.id); window.setTimeout(() => setCopied(""), 1800);
    } catch { setError("Could not copy the invite. You can share the code shown on the card instead."); }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-10"><div className="mx-auto max-w-6xl">
      <Link href="/home" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300"><ArrowLeft size={16} /> Home</Link>
      <header className="mt-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">Learn better together</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Study groups</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-400">Create a group for your class or join a study circle with an invite link.</p></div><div className="grid size-14 place-items-center rounded-2xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"><UsersRound size={25} /></div></header>
      {error && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">{error}</p>}{notice && <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">{notice}</p>}
      <div className="mt-7 grid gap-5 lg:grid-cols-2">
        <form onSubmit={(event) => void submit(event, "create")} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"><Plus size={20} /></span><div><h2 className="font-bold">Create a study group</h2><p className="text-xs text-slate-500">You’ll get a shareable invite link.</p></div></div><label className="mt-5 block text-sm font-semibold">Group name<input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} minLength={3} required placeholder="Biology study circle" className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950" /></label><button disabled={busy || name.trim().length < 3} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:opacity-50"><Plus size={17} /> Create group</button></form>
        <form onSubmit={(event) => void submit(event, "join")} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300"><Link2 size={20} /></span><div><h2 className="font-bold">Join with an invite</h2><p className="text-xs text-slate-500">Paste a group code or open a friend’s link.</p></div></div><label className="mt-5 block text-sm font-semibold">Invite code<input value={inviteCode} onChange={(event) => setInviteCode(event.target.value.toUpperCase().replace(/[^A-F0-9]/g, "").slice(0, 10))} maxLength={10} required placeholder="A1B2C3D4E5" className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 font-mono text-sm tracking-[.14em] outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950" /></label><button disabled={busy || inviteCode.length !== 10} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-bold transition hover:border-indigo-300 hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"><UsersRound size={17} /> Join group</button></form>
      </div>
      <section className="mt-9"><div className="flex items-end justify-between gap-4"><div><h2 className="text-xl font-bold">Your groups</h2><p className="mt-1 text-sm text-slate-500">{groups.length} {groups.length === 1 ? "group" : "groups"}</p></div></div>
        {groups.length === 0 ? <div className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center dark:border-slate-700 dark:bg-slate-900"><UsersRound size={24} className="mx-auto text-slate-400" /><h3 className="mt-3 font-semibold">Your study space is waiting</h3><p className="mt-1 text-sm text-slate-500">Create a group or enter an invite from a classmate.</p></div> : <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{groups.map((group) => <article key={group.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-start justify-between gap-3"><div className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 text-sm font-bold text-white">{group.name.slice(0, 2).toUpperCase()}</div>{group.isOwner && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-200"><Crown size={12} /> Organizer</span>}</div><h3 className="mt-4 text-lg font-bold">{group.name}</h3><p className="mt-1 text-sm text-slate-500">{group.members.length} {group.members.length === 1 ? "member" : "members"}</p><div className="mt-4 flex -space-x-2">{group.members.slice(0, 5).map((member) => <span key={member.id} title={member.name ?? member.username ?? "Member"} className="grid size-9 place-items-center rounded-full border-2 border-white bg-indigo-100 text-xs font-bold text-indigo-800 dark:border-slate-900 dark:bg-indigo-900 dark:text-indigo-100">{(member.name ?? member.username ?? "?").slice(0, 1).toUpperCase()}</span>)}{group.members.length > 5 && <span className="grid size-9 place-items-center rounded-full border-2 border-white bg-slate-100 text-[10px] font-semibold dark:border-slate-900 dark:bg-slate-700">+{group.members.length - 5}</span>}</div><div className="mt-5 flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><span className="min-w-0"><span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">Invite code</span><span className="font-mono text-sm font-bold tracking-widest">{group.inviteCode}</span></span><button type="button" onClick={() => void copyInvite(group)} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-50 dark:bg-slate-900 dark:text-indigo-300"><Copy size={13} />{copied === group.id ? <><Check size={13} />Copied</> : "Share"}</button></div><Link href={`/group/${group.id}`} className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-500">Open group space →</Link></article>)}</div>}
      </section>
    </div></main>
  );
}
