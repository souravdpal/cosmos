"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Clock3, Pause, Play, RotateCcw, Target, TimerReset } from "lucide-react";
import { addFocusSession, readFocusDay } from "@/lib/study/focus-store";

type FocusStats = { minutes: number; sessions: number; day: string };
const todayKey = () => new Date().toLocaleDateString("en-CA");

export default function StudyPage() {
  const [duration, setDuration] = useState(25);
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [topic, setTopic] = useState("");
  const [stats, setStats] = useState<FocusStats>({ minutes: 0, sessions: 0, day: todayKey() });
  const [complete, setComplete] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);

  useEffect(() => {
    let active = true;
    readFocusDay(todayKey()).then((saved) => { if (active && saved) setStats(saved); }).catch(() => { if (active) setStorageAvailable(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSeconds((remaining) => {
        if (remaining <= 1) {
          setRunning(false);
          setComplete(true);
          void addFocusSession(todayKey(), duration).then(setStats).catch(() => setStorageAvailable(false));
          return 0;
        }
        return remaining - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, duration]);

  const progress = useMemo(() => 1 - seconds / (duration * 60), [duration, seconds]);
  const timeLabel = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const chooseDuration = (value: number) => { if (running) return; setDuration(value); setSeconds(value * 60); setComplete(false); };
  const reset = () => { setRunning(false); setSeconds(duration * 60); setComplete(false); };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <Link href="/home" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300"><ArrowLeft size={16} /> Home</Link>
        <header className="mt-6"><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">One thing at a time</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Study dashboard</h1><p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-400">Set a focus block, put your phone aside, and give one topic your attention.</p></header>
        <div className="mt-8 grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
          <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 p-6 text-white sm:p-9">
              <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-100">Focus session</p><h2 className="mt-2 text-2xl font-bold">Make this block count.</h2></div><span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium">{running ? "In progress" : "Ready when you are"}</span></div>
              <label className="mt-6 block max-w-md text-sm font-medium text-indigo-50">What are you working on?
                <input value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={80} placeholder="e.g. Biology · Cell structure" className="mt-2 block w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm text-white outline-none placeholder:text-indigo-100/70 focus:border-white/70 focus:ring-4 focus:ring-white/10" />
              </label>
            </div>
            <div className="grid gap-6 p-5 sm:grid-cols-[1fr_1fr] sm:p-8">
              <div className="flex flex-col items-center justify-center rounded-3xl bg-slate-50 p-6 dark:bg-slate-800/70">
                <div className="grid size-56 place-items-center rounded-full p-3 sm:size-64" style={{ background: `conic-gradient(#6366f1 ${progress * 360}deg, #e2e8f0 ${progress * 360}deg)` }}>
                  <div className="grid size-full place-items-center rounded-full bg-white dark:bg-slate-900"><div className="text-center"><Clock3 className="mx-auto mb-2 text-indigo-600 dark:text-indigo-300" size={22} /><p className="font-mono text-5xl font-bold tracking-tight sm:text-6xl" aria-live="off">{timeLabel}</p><p className="mt-2 text-xs font-semibold uppercase tracking-[.16em] text-slate-500">{complete ? "Session complete" : "Focus time"}</p></div></div>
                </div>
                <div className="mt-5 flex flex-wrap justify-center gap-2" aria-label="Focus duration">
                  {[25, 50].map((value) => <button key={value} type="button" onClick={() => chooseDuration(value)} disabled={running} aria-pressed={duration === value} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${duration === value ? "bg-indigo-600 text-white" : "bg-white text-slate-600 hover:bg-indigo-50 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"}`}>{value} min</button>)}
                </div>
              </div>
              <div className="flex flex-col justify-center">
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5 dark:border-indigo-900 dark:bg-indigo-950/40"><div className="flex items-center gap-2 text-indigo-800 dark:text-indigo-200"><Target size={18} /><h3 className="font-semibold">Your focus</h3></div><p className="mt-2 text-lg font-bold">{topic.trim() || "Choose one small task"}</p><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">Silence notifications and take a short break when your timer ends.</p></div>
                <div className="mt-5 flex gap-3">
                  <button type="button" onClick={() => { if (seconds === 0) setSeconds(duration * 60); setComplete(false); setRunning((value) => !value); }} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-500">{running ? <><Pause size={18} /> Pause</> : <><Play size={18} fill="currentColor" /> {seconds === duration * 60 ? "Start focus" : "Resume"}</>}</button>
                  <button type="button" onClick={reset} aria-label="Reset timer" className="grid size-12 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"><RotateCcw size={17} /></button>
                </div>
                {complete && <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300"><Check size={17} /> Great work. Take a break before the next block.</p>}
              </div>
            </div>
          </section>
          <aside className="space-y-5">
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-slate-500">Today</p><h2 className="mt-1 text-xl font-bold">Your focus time</h2></div><span className="grid size-11 place-items-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-300"><TimerReset size={20} /></span></div><div className="mt-6 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800"><p className="text-xs text-slate-500">Minutes</p><p className="mt-1 text-3xl font-bold">{stats.minutes}</p></div><div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800"><p className="text-xs text-slate-500">Sessions</p><p className="mt-1 text-3xl font-bold">{stats.sessions}</p></div></div><p className="mt-4 text-xs leading-5 text-slate-500">{storageAvailable ? "Focus totals stay in this browser on this device." : "This browser could not save focus totals. Your timer still works."}</p></section>
            <Link href="/study/todo" className="group block rounded-3xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"><p className="text-xs font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-300">Plan the next step</p><h2 className="mt-2 text-xl font-bold">Open your study to-do</h2><p className="mt-2 text-sm leading-6 text-slate-500">Add tasks and keep a simple list of what to work on.</p><span className="mt-4 inline-block text-sm font-semibold text-indigo-700 group-hover:underline dark:text-indigo-300">View tasks →</span></Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
