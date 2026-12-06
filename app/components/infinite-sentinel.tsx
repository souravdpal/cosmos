"use client";

import { useEffect, useRef } from "react";

export default function InfiniteSentinel({
  hasMore,
  loading,
  onLoad,
}: {
  hasMore: boolean;
  loading: boolean;
  onLoad: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const loadRef = useRef(onLoad);
  useEffect(() => { loadRef.current = onLoad; }, [onLoad]);
  useEffect(() => {
    const node = ref.current;
    if (!node || !hasMore || loading) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadRef.current();
    }, { rootMargin: "500px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading]);
  if (!hasMore && !loading) return null;
  return <div ref={ref} className="py-6 text-center text-sm text-slate-500" aria-live="polite">{loading ? "Loading more…" : "Scroll for more"}</div>;
}
