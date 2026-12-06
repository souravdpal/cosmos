"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Home, MessageCircle, UsersRound, ClipboardList, UserCircle, BookOpenCheck } from "lucide-react";

const links = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/test/student", label: "My tests", icon: BookOpen },
  { href: "/test/dashboard", label: "Results", icon: ClipboardList },
  { href: "/group", label: "Groups", icon: UsersRound },
  { href: "/social", label: "Social", icon: MessageCircle },
  { href: "/courses", label: "Courses", icon: BookOpenCheck },
  { href: "/account", label: "Account", icon: UserCircle },
];

export default function MainNavigation() {
  const pathname = usePathname();
  if (pathname.startsWith("/outh/")) return null;
  return <>
    <header className="sticky top-0 z-40 hidden border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90 md:block">
      <nav aria-label="Main navigation" className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4">
        <Link href="/home" className="font-black tracking-tight text-indigo-700 dark:text-indigo-300">Cosmos</Link>
        <div className="flex items-center gap-1">{links.map(({href,label})=><Link key={href} href={href} aria-current={pathname===href?"page":undefined} className={`rounded-xl px-2.5 py-2 text-sm font-semibold transition ${pathname===href?"bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200":"text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900"}`}>{label}</Link>)}<Link href="/teacher" className="ml-1 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">Teacher</Link></div>
      </nav>
    </header>
    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/95 md:hidden">
      <div className="mx-auto grid max-w-lg grid-cols-7">{links.map(({href,label,icon:Icon})=><Link key={href} href={href} aria-current={pathname===href?"page":undefined} className={`flex min-h-14 min-w-0 touch-manipulation flex-col items-center justify-center gap-1 rounded-lg text-[9px] font-semibold ${pathname===href?"text-indigo-700 dark:text-indigo-300":"text-slate-500 dark:text-slate-400"}`}><Icon size={18}/><span className="max-w-full truncate px-0.5">{label}</span></Link>)}</div>
    </nav>
  </>;
}
