"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, BookOpen, Copy, ImagePlus, Send, UsersRound } from "lucide-react";
import { io } from "socket.io-client";

type GroupData = { id: string; name: string; description: string; inviteCode: string; isOwner: boolean; members: Array<{ id: string; name: string; username: string }> };
type Message = { id: string; text: string; testId: string | null; imageUrl: string | null; senderId: string; senderName: string; createdAt: string };
type SharedTest = { id: string; name: string; examLevel: string | null; href: string };
export default function GroupSpace({ params }: { params: Promise<{ groupId: string }> }) {
  const [groupId, setGroupId] = useState(""); const [group, setGroup] = useState<GroupData | null>(null); const [messages, setMessages] = useState<Message[]>([]); const [tests, setTests] = useState<SharedTest[]>([]);
  const [description, setDescription] = useState(""); const [draft, setDraft] = useState(""); const [imageFile, setImageFile] = useState<File|null>(null); const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [copied, setCopied] = useState(false); const [socketConnected, setSocketConnected] = useState(false);
  useEffect(() => { void params.then((value) => setGroupId(value.groupId)); }, [params]);
  const load = useCallback(async () => { if (!groupId) return; const response = await fetch(`/api/groups/${encodeURIComponent(groupId)}`); const body = await response.json(); if (!response.ok) throw new Error(body.message ?? "Could not open group."); setGroup(body.group); setDescription(body.group.description); setMessages(body.messages); setTests(body.sharedTests); }, [groupId]);
  useEffect(() => { void load().catch((e) => setError(e.message)); }, [load]);
  useEffect(() => {
    if (!groupId) return;
    let active = true;
    let socket: ReturnType<typeof io> | null = null;
    void fetch("/api/realtime/status", { cache: "no-store" }).then((response) => response.json()).then((status: { socket?: boolean }) => {
      if (!active || !status.socket) return;
      socket = io({ withCredentials: true });
      socket.on("connect", () => { setSocketConnected(true); socket?.emit("group:join", groupId, (joined: boolean) => { if (!joined) setError("You no longer have access to this group."); }); });
      socket.on("disconnect", () => setSocketConnected(false));
      socket.on("connect_error", () => { setSocketConnected(false); socket?.disconnect(); });
      socket.on("group:new", (message: Message) => setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message].slice(-100)));
    }).catch(() => setSocketConnected(false));
    return () => { active = false; setSocketConnected(false); socket?.disconnect(); };
  }, [groupId]);
  useEffect(() => {
    if (!groupId || socketConnected) return;
    const refresh = async () => {
      try { const response = await fetch(`/api/groups/${encodeURIComponent(groupId)}`, { cache: "no-store" }); if (response.ok) { const body = await response.json(); setMessages(body.messages); } }
      catch { /* Keep the current messages visible while offline; retry on the next interval. */ }
    };
    const timer = window.setInterval(() => void refresh(), 2500);
    return () => window.clearInterval(timer);
  }, [groupId, socketConnected]);
  const send = async (event: FormEvent) => { event.preventDefault(); if ((!draft.trim()&&!imageFile) || busy) return; setBusy(true); setError(""); try { const form = new FormData(); form.set("text", draft); if(imageFile)form.set("image",imageFile); const response = await fetch(`/api/groups/${groupId}/messages`, { method: "POST", body: form }); const body = await response.json(); if (!response.ok) throw new Error(body.message ?? "Could not send message."); setMessages((current) => current.some((item) => item.id === body.message.id) ? current : [...current, body.message].slice(-100)); setDraft(""); setImageFile(null); if (body.message.testId) await load(); } catch (e) { setError(e instanceof Error ? e.message : "Could not send message."); } finally { setBusy(false); } };
  const saveDescription = async (event: FormEvent) => { event.preventDefault(); const response = await fetch(`/api/groups/${groupId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ description }) }); const body = await response.json(); if (!response.ok) setError(body.message ?? "Could not save description."); else await load(); };
  const copyInvite = async () => { if (!group) return; try { await navigator.clipboard.writeText(`${location.origin}/group?invite=${group.inviteCode}`); setCopied(true); setTimeout(()=>setCopied(false),1500); } catch { setError("Could not copy this invite link."); } };

  return <main className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-10"><div className="mx-auto max-w-7xl"><Link href="/group" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300"><ArrowLeft size={16}/> All groups</Link>
    {error&&<p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}
    {!group?<div className="mt-6 h-40 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800"/>:<><header className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">Study group space</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">{group.name}</h1><p className="mt-2 text-sm text-slate-500">{group.members.length} members · group chat and shared tests</p></div><button onClick={()=>void copyInvite()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold dark:border-slate-700"><Copy size={16}/>{copied?"Invite copied":"Invite members"}</button></header>
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]"><section className="flex min-h-[70vh] flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-2 border-b border-slate-100 p-4 font-bold dark:border-slate-800"><UsersRound size={18}/> Group conversation</div><div className="flex-1 space-y-3 overflow-y-auto p-4">{messages.map((message)=><article key={message.id} className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-800"><div className="flex justify-between gap-3"><p className="text-sm font-bold">{message.senderName}</p><time className="text-[11px] text-slate-500">{new Date(message.createdAt).toLocaleString()}</time></div>{message.testId?<p className="mt-2 text-sm">Shared a test · <Link className="font-semibold text-indigo-700 underline dark:text-indigo-300" href={`/test/${message.testId}`}>Open test</Link></p>:<p className="mt-2 whitespace-pre-wrap text-sm leading-6">{message.text}</p>}{message.imageUrl&&<Image src={message.imageUrl} alt="Study image shared with this group" width={900} height={700} unoptimized className="mt-3 max-h-96 w-full rounded-xl object-contain"/>}</article>)}{messages.length===0&&<p className="py-12 text-center text-sm text-slate-500">Welcome to the group. Share a study question or test link to start.</p>}</div><form onSubmit={(event)=>void send(event)} className="flex flex-wrap items-center gap-2 border-t border-slate-100 p-3 dark:border-slate-800"><label className="grid size-11 cursor-pointer place-items-center rounded-xl border border-slate-200 dark:border-slate-700" title={imageFile?.name??"Attach study image"}><ImagePlus size={18}/><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e)=>setImageFile(e.target.files?.[0]??null)}/></label><input value={draft} onChange={(e)=>setDraft(e.target.value)} maxLength={2000} placeholder={imageFile?imageFile.name:"Message or paste a Cosmos test link…"} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-950"/><button disabled={busy||(!draft.trim()&&!imageFile)} className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white"><Send size={17}/></button></form></section>
      <aside className="space-y-5"><section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-2"><BookOpen size={18}/><h2 className="font-bold">Shared tests</h2></div>{tests.length?<div className="mt-3 space-y-2">{tests.map((test)=><Link key={test.id} href={test.href} className="block rounded-xl bg-slate-50 p-3 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950"><p className="text-sm font-semibold">{test.name}</p>{test.examLevel&&<p className="mt-1 text-xs text-slate-500">{test.examLevel}</p>}</Link>)}</div>:<p className="mt-3 text-sm text-slate-500">Paste a test link in the group chat to share it here.</p>}</section>
      <section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><h2 className="font-bold">About this group</h2>{group.isOwner?<form onSubmit={(event)=>void saveDescription(event)}><textarea value={description} onChange={(e)=>setDescription(e.target.value)} maxLength={500} rows={4} placeholder="Set the group’s study focus…" className="mt-3 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-950"/><button className="mt-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">Save description</button></form>:<p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{description||"No description yet."}</p>}</section>
      <section className="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><h2 className="font-bold">Members</h2><div className="mt-3 space-y-2">{group.members.map((member)=><div key={member.id} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"><p className="text-sm font-semibold">{member.name}</p><p className="text-xs text-indigo-600">@{member.username}</p></div>)}</div></section></aside></div></>}
  </div></main>;
}
