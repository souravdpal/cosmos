import { Suspense } from "react";
import StartTest from "./components/start-test";

export default function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="grid min-h-screen place-items-center bg-slate-50 px-4 dark:bg-slate-950">
          <div className="w-full max-w-3xl animate-pulse rounded-3xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="h-7 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
            <div className="mt-4 h-4 w-full rounded bg-slate-100 dark:bg-slate-800" />
            <div className="mt-2 h-4 w-4/5 rounded bg-slate-100 dark:bg-slate-800" />
          </div>
        </main>
      }
    >
      <TestContent params={params} />
    </Suspense>
  );
}

async function TestContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StartTest testId={id} />;
}
