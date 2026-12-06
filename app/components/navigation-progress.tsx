"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export default function NavigationProgress() {
  const pathname = usePathname();
  const [active, setActive] = useState(false);
  useEffect(() => {
    const start = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const next = new URL(anchor.href, window.location.href);
      if (next.origin === location.origin && next.pathname !== location.pathname) setActive(true);
    };
    document.addEventListener("click", start, true);
    return () => document.removeEventListener("click", start, true);
  }, []);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setActive(false), 250);
    return () => window.clearTimeout(timer);
  }, [pathname, active]);
  return active ? <div className="fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-indigo-100 dark:bg-indigo-950"><div className="h-full w-2/5 animate-[progress_1s_ease-in-out_infinite] bg-indigo-600"/></div> : null;
}
