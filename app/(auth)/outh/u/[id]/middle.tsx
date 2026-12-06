"use client";

import React, { useState } from "react";
import { BookOpenCheck, ShieldCheck, Sparkles } from "lucide-react";
import LoginForm from "./components/loginform";
import RegisterForm from "./components/registerform";

export default  function AuthPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
 
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-100 via-slate-50 to-violet-100 p-4 dark:from-indigo-950 dark:via-slate-950 dark:to-violet-950 sm:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute -left-28 top-1/4 size-80 rounded-full bg-indigo-400/20 blur-3xl"/>
      <section className="relative grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/70 bg-white/80 shadow-2xl shadow-indigo-950/10 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85 lg:grid-cols-[.9fr_1.1fr]">
      <aside className="hidden flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-700 to-violet-800 p-10 text-white lg:flex"><div><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-white/15"><BookOpenCheck size={23}/></span><span className="text-xl font-black tracking-tight">Cosmos</span></div><p className="mt-16 text-xs font-bold uppercase tracking-[.22em] text-indigo-200">Learn with clarity</p><h1 className="mt-3 max-w-sm text-4xl font-bold leading-tight">Your study space, ready when you are.</h1><p className="mt-4 max-w-sm text-sm leading-6 text-indigo-100">Build tests, review your progress, and stay connected to your study groups.</p></div><div className="space-y-3 text-sm text-indigo-100"><p className="flex items-center gap-2"><ShieldCheck size={17}/>Verified email sign-in</p><p className="flex items-center gap-2"><Sparkles size={17}/>Personal learning dashboard</p></div></aside>
      <div className="flex flex-col items-center justify-center p-4 sm:p-8 lg:p-10">
      <div className="mb-6 flex w-full max-w-md items-center justify-between gap-3 lg:hidden"><span className="font-black tracking-tight text-indigo-700 dark:text-indigo-300">Cosmos</span><span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500"><ShieldCheck size={15}/>Secure sign-in</span></div>
      <div className="mb-6 flex w-full max-w-md rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
        <button
          type="button"
          onClick={() => setMode("login")}
          className={`px-6 py-1.5 text-sm font-medium rounded-lg transition-all ${
            mode === "login"
              ? "bg-zinc-100 text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white"
              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
          }`}
        >
          Login
        </button>
        <button
          type="button"
          onClick={() => setMode("register")}
          className={`px-6 py-1.5 text-sm font-medium rounded-lg transition-all ${
            mode === "register"
              ? "bg-zinc-100 text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-white"
              : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
          }`}
        >
          Register
        </button>
      </div>

      {/* Conditional Rendering based on state */}
      {mode === "login" ? (
        <LoginForm onSwitchToRegister={() => setMode("register")} />
      ) : (
        <RegisterForm onSwitchToLogin={() => setMode("login")} />
      )}
      </div>
      </section>
    </main>
  );
}
