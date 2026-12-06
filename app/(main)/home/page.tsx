import Card from "./components/card";

export default function HomePage() {
  return (
    <div className="min-h-screen overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-100 via-slate-50 to-slate-100 dark:from-indigo-950 dark:via-slate-950 dark:to-slate-950">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -right-32 -top-48 size-[30rem] rounded-full bg-violet-300/20 blur-3xl dark:bg-indigo-500/10" />
        <div className="absolute -bottom-40 -left-40 size-[28rem] rounded-full bg-sky-300/20 blur-3xl dark:bg-violet-500/10" />
      </div>
      <div className="relative"><Card /></div>
    </div>
  );
}
