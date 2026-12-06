import MainCard from "./maincard";
import Link from "next/link";

const cards = [
  { title: "Create test", discription: "Build, share, and review a test for your class.", link: "/test/new?mode=tutor&console=hybrid", eyebrow: "For teachers" },
  { title: "Teacher dashboard", discription: "Open your test workspaces, submissions, and pending reviews.", link: "/teacher", eyebrow: "For teachers" },
  { title: "My tests", discription: "Find tests shared with you and continue a saved attempt.", link: "/test/student", eyebrow: "For students" },
  { title: "Results dashboard", discription: "Review scores, feedback, and your full attempt history.", link: "/test/dashboard", eyebrow: "Progress" },
  { title: "AI test studio", discription: "Create a revision test from a topic or learning goal.", link: "/test/new?mode=ai&console=hybrid", eyebrow: "Create with AI" },
  { title: "Study to-do", discription: "Turn your revision goals into a simple, trackable plan.", link: "/study/todo?medium=root", eyebrow: "Stay on track" },
  { title: "Study dashboard", discription: "Focus with a timer and build a steady study rhythm.", link: "/study", eyebrow: "Focus time" },
  { title: "Analysis", discription: "See score trends and topics to revisit from your attempts.", link: "/stats?overview=true", eyebrow: "Learn from results" },
  { title: "Past attempts", discription: "Return to completed tests, marks, and explanations.", link: "/test", eyebrow: "Test history" },
  { title: "Groups", discription: "Create a study group or join classmates with an invite code.", link: "/group", eyebrow: "Study together" },
  { title: "Community", discription: "Set up your study profile and discover other learners.", link: "/social?utm_medium=root", eyebrow: "Meet learners" },
  { title: "Courses", discription: "Create a guided course, add lessons, connect tests, and teach with AI support.", link: "/courses", eyebrow: "Teach and learn" },
];

export default function Card() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-8">
      <header className="mb-8 flex flex-col justify-between gap-5 sm:mb-10 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3 py-1.5 text-xs font-bold uppercase tracking-[.15em] text-indigo-700 shadow-sm dark:border-indigo-900 dark:bg-slate-900 dark:text-indigo-300">
            <span className="size-2 rounded-full bg-emerald-500" /> Your learning space
          </p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-4xl lg:text-5xl">Learn, teach, and see your progress.</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-400 sm:text-base">Everything you need for tests, study sessions, and the next step in your learning.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/test/dashboard" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500">Open my dashboard</Link>
          <Link href="/test/new?mode=ai&console=hybrid" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">Create with AI</Link>
        </div>
      </header>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Your tools</h2>
        <span className="text-xs text-slate-500">{cards.length} workspaces</span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:gap-5">
        {cards.map((card) => <MainCard key={card.title} {...card} />)}
      </div>
    </main>
  );
}
