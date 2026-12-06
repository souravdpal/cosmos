"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  BookOpenCheck,
  Bot,
  ClipboardCheck,
  Clock3,
  Compass,
  BookOpen,
  GraduationCap,
  History,
  LibraryBig,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  "Create test": ClipboardCheck,
  "Teacher dashboard": BarChart3,
  "My tests": BookOpenCheck,
  "Results dashboard": GraduationCap,
  "AI test studio": Bot,
  "Study to-do": Clock3,
  "Study dashboard": LibraryBig,
  Analysis: BarChart3,
  "Past attempts": History,
  Groups: UsersRound,
  Community: Compass,
  Courses: BookOpen,
};

export default function MainCard({
  title,
  discription,
  link,
  eyebrow,
}: {
  title: string;
  discription: string;
  link: string;
  eyebrow: string;
}) {
  const Icon = icons[title] ?? BookOpenCheck;
  return (
    <Link
      href={link}
      className="group flex min-h-56 flex-col rounded-[1.6rem] border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-[0_20px_45px_-28px_rgba(79,70,229,.55)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/30 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-700 transition group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950 dark:text-indigo-300">
          <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <span className="grid size-9 place-items-center rounded-full text-slate-400 transition group-hover:bg-indigo-50 group-hover:text-indigo-700 dark:group-hover:bg-indigo-950 dark:group-hover:text-indigo-300">
          <ArrowUpRight size={18} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-5 text-[11px] font-bold uppercase tracking-[.16em] text-indigo-600 dark:text-indigo-300">{eyebrow}</p>
      <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-white">{title}</h2>
      <p className="mt-2 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-400">{discription}</p>
    </Link>
  );
}
