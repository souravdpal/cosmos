"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, CalendarDays, Check, CheckCircle2, Circle, Plus, Trash2 } from "lucide-react";

type Todo = { id: string; title: string; due: string; done: boolean; createdAt: number };

export default function TodoPage() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/study/todos").then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load your study tasks.");
      if (active) setTodos(data.todos as Todo[]);
    }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load your study tasks."); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);

  const visible = useMemo(() => todos.filter((todo) => filter === "all" || (filter === "open" ? !todo.done : todo.done)), [todos, filter]);
  const openCount = todos.filter((todo) => !todo.done).length;
  const doneCount = todos.length - openCount;

  const addTodo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setError("");
    try {
      const response = await fetch("/api/study/todos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: clean, due }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not save this task.");
      setTodos((current) => [data.todo as Todo, ...current]); setTitle(""); setDue("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save this task."); }
  };

  const update = async (id: string, change: Partial<Todo>) => {
    setError("");
    try {
      const response = await fetch(`/api/study/todos/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...(change.done !== undefined ? { done: change.done } : {}), ...(change.title !== undefined ? { title: change.title } : {}), ...(change.due !== undefined ? { due: change.due } : {}) }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || "Could not update this task.");
      setTodos((current) => current.map((todo) => todo.id === id ? { ...todo, ...change } : todo));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update this task."); }
  };
  const removeTodo = async (id: string) => {
    setError("");
    try { const response = await fetch(`/api/study/todos/${encodeURIComponent(id)}`, { method: "DELETE" }); const data = await response.json(); if (!response.ok) throw new Error(data.message || "Could not delete this task."); setTodos((current) => current.filter((todo) => todo.id !== id)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete this task."); }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/home" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300"><ArrowLeft size={16} /> Home</Link>
        <header className="mt-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">Small steps, steady progress</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Study to-do</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-400">Capture what you want to learn, then check it off one task at a time.</p></div><Link href="/study" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900">Start a focus session</Link></header>
        {!loaded && <p className="text-sm text-slate-500">Loading your study tasks…</p>}{error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-200">{error}</p>}
        <section className="mt-8 grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
          <form onSubmit={addTodo} className="h-fit rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"><Plus size={21} /></span><div><h2 className="font-bold">Add a study task</h2><p className="text-xs text-slate-500">Keep the next step clear and specific.</p></div></div><label className="mt-5 block text-sm font-semibold">Task<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Review cell structure" className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 dark:border-slate-700 dark:bg-slate-950" /></label><label className="mt-4 block text-sm font-semibold">Due date <span className="font-normal text-slate-400">(optional)</span><input type="date" value={due} onChange={(event) => setDue(event.target.value)} className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-950" /></label><button disabled={!title.trim() || !loaded} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"><Plus size={17} /> Add task</button><p className="mt-3 text-center text-xs text-slate-500">Tasks sync to your account.</p></form>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-xl font-bold">Your list</h2><p className="mt-1 text-sm text-slate-500">{openCount} left · {doneCount} completed</p></div><div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">{(["all", "open", "done"] as const).map((value) => <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value} className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize transition ${filter === value ? "bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-indigo-200" : "text-slate-500"}`}>{value}</button>)}</div></div>
            <div className="mt-5 space-y-3">{visible.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-12 text-center dark:border-slate-700"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300"><CheckCircle2 size={22} /></span><h3 className="mt-4 font-semibold">{todos.length === 0 ? "Your plan starts here" : filter === "open" ? "All caught up" : "Nothing in this view"}</h3><p className="mt-1 text-sm text-slate-500">{todos.length === 0 ? "Add one small study task to get started." : "Choose another filter to see more tasks."}</p></div> : visible.map((todo) => <article key={todo.id} className={`flex items-start gap-3 rounded-2xl border p-4 transition ${todo.done ? "border-slate-100 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/40" : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"}`}><button type="button" onClick={() => update(todo.id, { done: !todo.done })} aria-label={todo.done ? "Mark task incomplete" : "Complete task"} className="mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-300">{todo.done ? <CheckCircle2 size={21} /> : <Circle size={21} />}</button><div className="min-w-0 flex-1"><p className={`break-words text-sm font-semibold ${todo.done ? "text-slate-400 line-through" : ""}`}>{todo.title}</p>{todo.due && <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500"><CalendarDays size={13} /> Due {new Date(`${todo.due}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</p>}</div>{todo.done && <Check size={15} className="shrink-0 text-emerald-600" />}<button type="button" onClick={() => removeTodo(todo.id)} aria-label={`Delete ${todo.title}`} className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"><Trash2 size={16} /></button></article>)}</div>
          </section>
        </section>
      </div>
    </main>
  );
}
