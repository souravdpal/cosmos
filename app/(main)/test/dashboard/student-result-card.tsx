import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import HideTestButton from "./hide-test-button";
import MathContent from "../[id]/components/math-content";
import StudentQuestionThread, { type StudentTeacherQuestion } from "./student-question-thread";
import ResultShareButton from "./result-share-button";

interface ReviewOption {
  id: string;
  text: string;
  iscorrect: boolean;
}

interface ReviewQuestion {
  id: string;
  sno: number;
  text: string;
  explain: string;
  mark: number;
  type: string;
  acceptedAnswers: string[];
  options: ReviewOption[];
}

interface ReviewAnswer {
  id: string;
  selectedOptionIds: string[];
  textAnswer: string | null;
  imageUrl: string | null;
  ocrText: string | null;
  marksAwarded: number | null;
  estimatedMarks: number | null;
  confidence: number | null;
  feedback: string | null;
  gradingStatus: string;
  question: ReviewQuestion;
}

export interface StudentResultView {
  id: string;
  attempt: number;
  marks: number;
  maxMarks: number;
  estimatedMarks: number | null;
  gradingStatus: string;
  submittedAt: string;
  timetaken: number;
  test: { id: string; name: string; examLevel: string | null };
  questAnswered: ReviewAnswer[];
  studentQuestions: StudentTeacherQuestion[];
}

interface ClassAggregate {
  count: number;
  averagePercent: number;
  topPercent: number;
}

const isObjective = (type: string) =>
  type === "mcq_single" || type === "mcq_multiple" || type === "true_false";
const sameIds = (left: string[], right: string[]) => {
  const sortedRight = [...right].sort();
  return left.length === sortedRight.length && [...left].sort().every((id, index) => id === sortedRight[index]);
};

export default function StudentResultCard({
  result,
  classAggregate,
}: {
  result: StudentResultView;
  classAggregate: ClassAggregate | null;
}) {
  const needsReview =
    result.gradingStatus !== "graded" ||
    result.questAnswered.length === 0 ||
    result.questAnswered.some((answer) => answer.marksAwarded === null);

  return (
    <article
      id={`student-result-${result.id}`}
      className="scroll-mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">
            Attempt {result.attempt}
          </p>
          <h3 className="mt-1 text-xl font-bold">{result.test.name}</h3>
          <p className="mt-1 text-sm text-slate-500">
            {new Date(result.submittedAt).toLocaleString()} · {Math.floor(result.timetaken / 60)} min
            {result.test.examLevel ? ` · ${result.test.examLevel}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${
          needsReview
            ? "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
            : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
        }`}>
          {needsReview ? "Review pending" : "Final result"}
        </span><ResultShareButton testId={result.test.id} resultId={result.id}/><Link href={`/api/results/${encodeURIComponent(result.id)}/pdf`} className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:text-slate-200">Download PDF</Link><HideTestButton testId={result.test.id}/></div>
      </header>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ScoreTile label={needsReview ? "Final score" : "Official score"} value={needsReview ? "Pending review" : `${result.marks} / ${result.maxMarks}`} />
        {result.estimatedMarks !== null && needsReview && (
          <ScoreTile label="AI estimate · provisional" value={`${result.estimatedMarks} / ${result.maxMarks}`} />
        )}
        {classAggregate && (
          <>
            <ScoreTile label="Class average · anonymous" value={`${classAggregate.averagePercent}%`} />
            <ScoreTile label="Top score · anonymous" value={`${classAggregate.topPercent}%`} />
          </>
        )}
      </div>
      {classAggregate && (
        <p className="mt-3 text-xs text-slate-500">
          Class statistics use {classAggregate.count} fully graded attempt{classAggregate.count === 1 ? "" : "s"}; no student names or individual results are shown.
        </p>
      )}

      <details className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800" open>
        <summary className="cursor-pointer font-semibold">Question-by-question review</summary>
        <ol className="mt-4 space-y-4">
          {result.questAnswered.map((answer) => {
            const correctIds = answer.question.options.filter((option) => option.iscorrect).map((option) => option.id);
            const correct = needsReview
              ? null
              : isObjective(answer.question.type)
                ? sameIds(answer.selectedOptionIds, correctIds)
                : answer.marksAwarded === null
                ? null
                : answer.marksAwarded === answer.question.mark;
            const selectedOptions = answer.question.options.filter((option) =>
              answer.selectedOptionIds.includes(option.id),
            );
            const correctOptions = answer.question.options.filter((option) => option.iscorrect);
            const status =
              correct === null
                ? "Teacher review pending"
                : correct
                  ? "Correct"
                  : answer.marksAwarded !== null && answer.marksAwarded > 0
                    ? "Partial credit"
                    : "Review this answer";

            return (
              <li key={answer.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Question {answer.question.sno} · {answer.question.mark} {answer.question.mark === 1 ? "mark" : "marks"}
                    </p>
                    <div className="mt-2 text-base font-semibold leading-7">
                      <MathContent text={answer.question.text} />
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                    correct === true
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                      : correct === false
                        ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                  }`}>
                    {needsReview ? status : `${status} · ${answer.marksAwarded === null ? "—" : answer.marksAwarded}/${answer.question.mark}`}
                  </span>
                </div>

                {selectedOptions.length > 0 && (
                  <ReviewBlock label="Your selection">
                    {selectedOptions.map((option) => <MathContent key={option.id} text={option.text} />)}
                  </ReviewBlock>
                )}
                {answer.textAnswer && (
                  <ReviewBlock label="Your written answer"><MathContent text={answer.textAnswer} /></ReviewBlock>
                )}
                {answer.imageUrl && (
                  <a href={answer.imageUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block">
                    <Image src={answer.imageUrl} alt={`Your answer for question ${answer.question.sno}`} width={960} height={720} unoptimized className="max-h-60 rounded-xl border border-slate-200 object-contain dark:border-slate-700" />
                  </a>
                )}
                {correctOptions.length > 0 && (
                  <ReviewBlock label="Correct answer">
                    {correctOptions.map((option) => <MathContent key={option.id} text={option.text} />)}
                  </ReviewBlock>
                )}
                {answer.question.type === "short_answer" && answer.question.acceptedAnswers.length > 0 && (
                  <ReviewBlock label="Accepted answer">
                    {answer.question.acceptedAnswers.map((acceptedAnswer, index) => (
                      <MathContent key={`${index}-${acceptedAnswer}`} text={acceptedAnswer} />
                    ))}
                  </ReviewBlock>
                )}
                {answer.ocrText && (
                  <ReviewBlock label="Text recognized from image"><MathContent text={answer.ocrText} /></ReviewBlock>
                )}
                {answer.feedback && (
                  <ReviewBlock label={answer.gradingStatus === "ai_estimated" ? "AI feedback · provisional" : "Feedback"}>
                    <MathContent text={answer.feedback} />
                    {answer.confidence !== null && answer.gradingStatus === "ai_estimated" && (
                      <p className="mt-1 text-xs text-slate-500">AI confidence: {Math.round(answer.confidence * 100)}%</p>
                    )}
                  </ReviewBlock>
                )}
                {answer.question.explain && (
                  <ReviewBlock label="Explanation"><MathContent text={answer.question.explain} /></ReviewBlock>
                )}
              </li>
            );
          })}
        </ol>
      </details>

      <StudentQuestionThread resultId={result.id} initialQuestions={result.studentQuestions} />
    </article>
  );
}

function ScoreTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

function ReviewBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-3 rounded-xl bg-white p-3 text-sm dark:bg-slate-900">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <div className="space-y-1 leading-6">{children}</div>
    </div>
  );
}
