import Link from "next/link";
import { redirect } from "next/navigation";
import { validate_session } from "@/lib/cookies/cookies";
import User from "@/lib/db/models/User";
import { prisma } from "@/lib/config/prisma";
import RestoreTestButton from "./restore-test-button";

export default async function HiddenTestsPage() {
  const session = await validate_session(); if (!session.ok || !session.id) redirect("/outh/u/login");
  const user = await User.findById(String(session.id)).select({ hiddenTestIds: 1 }).lean();
  const tests = user?.hiddenTestIds?.length ? await prisma.test.findMany({ where: { id: { in: user.hiddenTestIds } }, select: { id: true, name: true, examLevel: true }, take: 200 }) : [];
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-12"><div className="mx-auto max-w-5xl"><Link href="/test/dashboard" className="text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">← Results dashboard</Link><header className="my-6"><p className="text-xs font-bold uppercase tracking-[.18em] text-slate-500">Archived view</p><h1 className="mt-2 text-3xl font-bold">Hidden tests</h1><p className="mt-2 text-sm text-slate-500">Hiding a test only removes it from your dashboards. Your submissions and marks remain stored.</p></header>{tests.length?<div className="space-y-3">{tests.map((test)=><article key={test.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div><h2 className="font-bold">{test.name}</h2>{test.examLevel&&<p className="mt-1 text-sm text-slate-500">{test.examLevel}</p>}</div><div className="flex gap-2"><Link href={`/test/student/${test.id}`} className="rounded-lg border px-3 py-2 text-sm font-semibold dark:border-slate-700">View results</Link><RestoreTestButton testId={test.id}/></div></article>)}</div>:<div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">No hidden tests.</div>}</div></main>;
}
