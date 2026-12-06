interface DisplayTest {
  id: string;
  name: string;
  discribe: string | null;
  duration: number | null;
  questionCount: number;
  is_attempt_many: boolean;
}

interface AttemptSummary {
  attempt: number;
  marks: number;
  maxMarks: number;
  estimatedMarks: number | null;
  needsReview: boolean;
}

const Mytest = ({ test, latestAttempt }: { test: DisplayTest; latestAttempt: AttemptSummary | null }) => {
  return (
    <article className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700">
      <div className="flex items-start justify-between gap-4">
        <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="size-6"
          >
            <path
              d="M7 3.75h7.5L19 8.25v12A1.75 1.75 0 0 1 17.25 22h-10.5A1.75 1.75 0 0 1 5 20.25V5.5A1.75 1.75 0 0 1 6.75 3.75Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M14 4v4.5h4.5M8.5 13h7m-7 3.5h7"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${
          latestAttempt
            ? "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
            : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
        }`}>
          {latestAttempt ? "Taken" : "Ready"}
        </span>
      </div>

      <div className="mt-5 flex-1">
        <h2 className="text-xl font-semibold tracking-tight text-slate-900 transition-colors group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-300">
          {test.name}
        </h2>
        {test.discribe && (
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
            {test.discribe}
          </p>
        )}
      </div>

      <div className="mt-6 flex items-center gap-5 border-t border-slate-100 pt-4 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
        <span className="inline-flex items-center gap-2">
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="size-4 text-slate-400"
          >
            <path
              d="M5 3.5h10A1.5 1.5 0 0 1 16.5 5v10a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 15V5A1.5 1.5 0 0 1 5 3.5Z"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M6.5 7h7m-7 3h7m-7 3h4"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
          {test.questionCount} questions
        </span>
        <span className="inline-flex items-center gap-2">
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="size-4 text-slate-400"
          >
            <circle
              cx="10"
              cy="10"
              r="6.5"
              stroke="currentColor"
              strokeWidth="1.4"
            />
            <path
              d="M10 6v4l2.5 1.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {test.duration ? `${test.duration} min` : "No time limit"}
        </span>
      </div>
      {latestAttempt && (
        <p className="mt-4 text-sm font-medium text-indigo-700 dark:text-indigo-300">
          Attempt {latestAttempt.attempt}
          {latestAttempt.needsReview
            ? " · Review pending"
            : ` · ${latestAttempt.marks} / ${latestAttempt.maxMarks}`}
          {test.is_attempt_many ? " · Retake available" : " · View result"}
        </p>
      )}
    </article>
  )
}

export default Mytest
