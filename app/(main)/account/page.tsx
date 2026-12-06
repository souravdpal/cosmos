import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck, UserRound } from "lucide-react";
import { validate_session } from "@/lib/cookies/cookies";
import User from "@/lib/db/models/User";
import LogoutButton from "@/app/components/logout-button";
import DeleteAccountForm from "./delete-account-form";

export default function AccountPage() { return <Suspense fallback={<AccountFallback/>}><AccountContent/></Suspense>; }
async function AccountContent() {
  const session = await validate_session(); if (!session.ok || !session.id) redirect("/outh/u/login");
  const user = await User.findById(String(session.id)).select({ name: 1, username: 1, email: 1, emailVerified: 1, isVerfied: 1 }).lean();
  if (!user) redirect("/outh/u/login");
  return <main className="min-h-screen bg-slate-50 px-4 py-7 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-10"><div className="mx-auto max-w-4xl"><Link href="/home" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300"><ArrowLeft size={16}/> Home</Link><header className="mt-6"><p className="text-xs font-bold uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-300">Your settings</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Account and security</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-400">Manage your profile, sign-in session, and account data.</p></header><section className="mt-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-4"><span className="grid size-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"><UserRound size={25}/></span><div><h2 className="text-xl font-bold">{user.name}</h2><p className="mt-0.5 text-sm text-indigo-700 dark:text-indigo-300">@{user.username}</p></div></div><LogoutButton/></div><div className="mt-6 grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Email</p><p className="mt-1 break-all text-sm font-semibold">{user.email}</p></div><div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800"><p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500"><ShieldCheck size={14}/> Email status</p><p className="mt-1 text-sm font-semibold">{user.emailVerified || user.isVerfied ? "Verified" : "Needs verification"}</p></div></div><p className="mt-4 text-xs leading-5 text-slate-500">Your password is stored as a secure hash and is never shown here.</p></section><div className="mt-5"><DeleteAccountForm/></div></div></main>;
}
function AccountFallback() { return <main className="min-h-screen bg-slate-50 p-6 dark:bg-slate-950"><div className="mx-auto max-w-4xl animate-pulse space-y-5"><div className="h-10 w-72 rounded-xl bg-slate-200 dark:bg-slate-800"/><div className="h-56 rounded-3xl bg-slate-200 dark:bg-slate-800"/><div className="h-60 rounded-3xl bg-slate-200 dark:bg-slate-800"/></div></main>; }
