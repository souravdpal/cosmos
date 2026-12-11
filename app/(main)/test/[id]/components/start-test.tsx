"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import MathContent from "./math-content";

interface Question {
  id: string;
  text: string;
  mark: number;
  sno: number;
  type: string;
  requiresImage: boolean;
  options: { id: string; text: string }[];
}

interface Test {
  id: string;
  name: string;
  description: string | null;
  examLevel: string | null;
  duration: number | null;
  attempt: number;
  questions: Question[];
}

interface Answer {
  selectedOptionIds: string[];
  textAnswer: string;
  imageUrl: string | null;
}

interface Result {
  resultId: string;
  marks: number;
  maxMarks: number;
  estimatedMarks: number | null;
  gradingStatus: string;
  warnings: string[];
}

interface LocalAttemptDraft {
  startedAt: number;
  index: number;
  answers: Record<string, Answer>;
}

const testCacheKey = (id: string) => `cosmos:test-cache:${id}`;
const attemptDraftKey = (id: string) => `cosmos:test-draft:${id}`;

const blankAnswer = (): Answer => ({ selectedOptionIds: [], textAnswer: "", imageUrl: null });
const QUESTION_TYPE_LABELS: Record<string, string> = {
  mcq_single: "Single choice",
  mcq_multiple: "Multiple choice",
  true_false: "True or false",
  short_answer: "Short answer",
  long_answer: "Long answer",
};
const timeLabel = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
const questionTypeLabel = (type: string) => QUESTION_TYPE_LABELS[type] ?? type.replaceAll("_", " ");

async function errorMessage(response: Response) {
  const body: unknown = await response.json().catch(() => null);
  return typeof body === "object" && body !== null && "message" in body && typeof body.message === "string"
    ? body.message
    : `Request failed (${response.status}).`;
}

export default function StartTest({ testId }: { testId: string }) {
  const [test, setTest] = useState<Test | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [usernameDraft, setUsernameDraft] = useState("");
  const [usernameError, setUsernameError] = useState("");
  const [savingUsername, setSavingUsername] = useState(false);
  const [alreadyAttempted, setAlreadyAttempted] = useState(false);
  const [started, setStarted] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const uploadInProgress = useRef(false);
  const [uploadError, setUploadError] = useState("");
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [draftStatus, setDraftStatus] = useState("Saved on this device");
  const submitLock = useRef(false);

  useEffect(() => {
    let active = true;
    const loadTest = async () => {
      try {
        const response = await fetch(`/api/tests/${encodeURIComponent(testId)}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!response.ok) throw new Error(await errorMessage(response));
        const payload: unknown = await response.json();
        if (typeof payload !== "object" || payload === null) throw new Error("Invalid test response.");
        if ("alreadyAttempted" in payload && payload.alreadyAttempted === true) {
          if (active) setAlreadyAttempted(true);
          return;
        }
        if (!("test" in payload) || typeof payload.test !== "object" || payload.test === null) {
          throw new Error("The test could not be loaded.");
        }
        const loadedTest = payload.test as Test;
        if (!Array.isArray(loadedTest.questions) || loadedTest.questions.length === 0) {
          throw new Error("This test has no questions.");
        }
        try { localStorage.setItem(testCacheKey(testId), JSON.stringify(loadedTest)); } catch { /* Private browsing may disable local storage. */ }
        const blankAnswers = Object.fromEntries(loadedTest.questions.map((question) => [question.id, blankAnswer()]));
        let savedDraft: LocalAttemptDraft | null = null;
        try {
          const rawDraft = localStorage.getItem(attemptDraftKey(testId));
          if (rawDraft) {
            const candidate = JSON.parse(rawDraft) as Partial<LocalAttemptDraft>;
            if (typeof candidate.startedAt === "number" && candidate.startedAt > 0 && candidate.answers && typeof candidate.answers === "object") savedDraft = candidate as LocalAttemptDraft;
          }
        } catch { /* Ignore invalid or inaccessible local drafts. */ }
        if (active) {
          setTest(loadedTest);
          setAnswers({ ...blankAnswers, ...(savedDraft?.answers ?? {}) });
          if (savedDraft) {
            setStartedAt(savedDraft.startedAt);
            setIndex(Math.min(Math.max(savedDraft.index ?? 0, 0), loadedTest.questions.length - 1));
            setStarted(true);
            setDraftStatus("Draft restored from this device");
          }
        }
      } catch (loadError) {
        let cachedTest: Test | null = null;
        let cachedDraft: LocalAttemptDraft | null = null;
        try {
          const rawTest = localStorage.getItem(testCacheKey(testId));
          if (rawTest) cachedTest = JSON.parse(rawTest) as Test;
          const rawDraft = localStorage.getItem(attemptDraftKey(testId));
          if (rawDraft) cachedDraft = JSON.parse(rawDraft) as LocalAttemptDraft;
        } catch { /* Keep the server error if there is no usable offline copy. */ }
        if (active && cachedTest?.id === testId && Array.isArray(cachedTest.questions) && cachedTest.questions.length) {
          const blankAnswers = Object.fromEntries(cachedTest.questions.map((question) => [question.id, blankAnswer()]));
          setTest(cachedTest);
          setAnswers({ ...blankAnswers, ...(cachedDraft?.answers ?? {}) });
          if (cachedDraft?.startedAt) { setStartedAt(cachedDraft.startedAt); setIndex(Math.min(Math.max(cachedDraft.index ?? 0, 0), cachedTest.questions.length - 1)); setStarted(true); }
          setDraftStatus("Offline copy restored · answers save on this device");
          setError("");
        } else if (active) setError(loadError instanceof Error ? loadError.message : "Could not load this test.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadTest();
    return () => {
      active = false;
    };
  }, [testId]);

  useEffect(() => {
    if (!test || !started || !startedAt || result) return;
    setDraftStatus("Saving…");
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(attemptDraftKey(test.id), JSON.stringify({ startedAt, index, answers } satisfies LocalAttemptDraft));
        setDraftStatus(navigator.onLine ? "Saved on this device" : "Offline · saved on this device");
      } catch { setDraftStatus("Could not save locally"); }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [answers, index, result, started, startedAt, test]);

  useEffect(() => {
    const updateOnlineStatus = () => setDraftStatus(navigator.onLine ? "Saved on this device" : "Offline · saved on this device");
    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);
    return () => { window.removeEventListener("online", updateOnlineStatus); window.removeEventListener("offline", updateOnlineStatus); };
  }, []);

  useEffect(() => {
    if (!startedAt || !test?.duration || result) return;
    const updateTime = () => setRemaining(
      Math.max(0, test.duration! * 60 - Math.floor((Date.now() - startedAt) / 1000)),
    );
    updateTime();
    const timer = window.setInterval(updateTime, 1000);
    return () => window.clearInterval(timer);
  }, [startedAt, test?.duration, result]);

  const updateAnswer = (questionId: string, patch: Partial<Answer>) => {
    setAnswers((current) => ({ ...current, [questionId]: { ...current[questionId], ...patch } }));
  };

  const submitTest = useCallback(async () => {
    if (!test || result || submitLock.current) return;
    if (uploadInProgress.current) {
      setError("Please wait for the answer image to finish uploading before submitting.");
      return;
    }
    submitLock.current = true;
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`/api/tests/${encodeURIComponent(test.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          timeTakenSeconds: startedAt ? Math.floor((Date.now() - startedAt) / 1000) : 0,
          answers: test.questions.map((question) => ({
            questionId: question.id,
            ...answers[question.id],
          })),
        }),
      });
      if (!response.ok) throw new Error(await errorMessage(response));
      setResult((await response.json()) as Result);
      try { localStorage.removeItem(attemptDraftKey(test.id)); } catch { /* Submission is already saved remotely. */ }
      setStarted(false);
      setConfirmSubmit(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Could not submit this test.");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }, [answers, result, startedAt, test, uploading]);

  useEffect(() => {
    if (started && remaining === 0 && !result) void submitTest();
  }, [remaining, result, started, submitTest]);

  const uploadImage = async (questionId: string, file?: File) => {
    if (!file) return;
    setUploadError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setUploadError("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setUploadError("Image must be 8 MB or smaller.");
      return;
    }
    uploadInProgress.current = true;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("questionId", questionId);
      const response = await fetch(`/api/tests/${encodeURIComponent(testId)}/image`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (!response.ok) throw new Error(await errorMessage(response));
      const payload: unknown = await response.json();
      if (typeof payload !== "object" || payload === null || !("url" in payload) || typeof payload.url !== "string") {
        throw new Error("Image upload returned an invalid response.");
      }
      updateAnswer(questionId, { imageUrl: payload.url });
    } catch (failure) {
      setUploadError(failure instanceof Error ? failure.message : "Image upload failed.");
    } finally {
      uploadInProgress.current = false;
      setUploading(false);
    }
  };

  const saveUsername = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setUsernameError("");
    setSavingUsername(true);
    try {
      const response = await fetch("/api/account/username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: usernameDraft }),
      });
      if (!response.ok) throw new Error(await errorMessage(response));
      window.location.reload();
    } catch (failure) {
      setUsernameError(failure instanceof Error ? failure.message : "Could not save your username.");
    } finally {
      setSavingUsername(false);
    }
  };

  if (loading) {
    return <main className="grid min-h-screen place-items-center bg-slate-50 dark:bg-slate-950"><p role="status">Loading test…</p></main>;
  }
  if (alreadyAttempted) {
    return (
      <MessageCard title="You’ve already taken this test">
        <p>Your saved result is available in the dashboard.</p>
        <Link className="mt-6 inline-flex rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white" href="/test/dashboard">View results dashboard</Link>
      </MessageCard>
    );
  }
  if (error && !test) {
    return (
      <MessageCard title="Test unavailable">
        <p>{error}</p>
        {error === "Add a username before taking tests." && (
          <form className="mt-5 text-left" onSubmit={saveUsername}>
            <label className="block text-sm font-medium" htmlFor="test-username">Choose a username</label>
            <input
              id="test-username"
              autoComplete="username"
              maxLength={32}
              required
              value={usernameDraft}
              onChange={(event) => setUsernameDraft(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              placeholder="your_username"
            />
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">3–32 characters: letters, numbers, dot, underscore or dash.</p>
            {usernameError && <p className="mt-2 text-sm text-rose-600 dark:text-rose-400" role="alert">{usernameError}</p>}
            <button
              className="mt-4 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-60"
              type="submit"
              disabled={savingUsername}
            >
              {savingUsername ? "Saving…" : "Save username"}
            </button>
          </form>
        )}
        <Link className="mt-6 inline-flex rounded-xl border border-slate-300 px-5 py-3 font-semibold dark:border-slate-700" href="/test/student">Back to available tests</Link>
      </MessageCard>
    );
  }
  if (result) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <section className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Test submitted</p>
          <h1 className="mt-2 text-3xl font-bold">{test?.name}</h1>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <Score label="Official marks so far" score={`${result.marks} / ${result.maxMarks}`} />
            <Score label="AI estimate" score={result.estimatedMarks === null ? "Unavailable" : `${result.estimatedMarks} / ${result.maxMarks}`} />
          </div>
          {result.gradingStatus === "needs_review" && <p className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">Long-answer marks are provisional until your teacher reviews them.</p>}
          {result.warnings.map((warning) => <p key={warning} className="mt-3 text-sm text-amber-700 dark:text-amber-300">{warning}</p>)}
          <Link className="mt-7 inline-flex rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white" href="/test/dashboard">Open results dashboard</Link>
        </section>
      </main>
    );
  }
  if (!test) return null;

  if (!started) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-12 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <section className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Attempt {test.attempt}</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{test.name}</h1>
          {test.description && <p className="mt-4 leading-7 text-slate-600 dark:text-slate-400">{test.description}</p>}
          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            <Fact label="Questions" value={String(test.questions.length)} />
            <Fact label="Time limit" value={test.duration ? `${test.duration} minutes` : "No limit"} />
            <Fact label="Total marks" value={String(test.questions.reduce((total, question) => total + question.mark, 0))} />
          </div>
          {test.examLevel && <p className="mt-5 text-sm text-slate-600 dark:text-slate-400">Level: {test.examLevel}</p>}
          <p className="mt-7 rounded-2xl border border-indigo-200 bg-indigo-50 p-5 text-sm leading-6 text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-100">
            Objective answers are marked automatically. Long-answer marks are AI estimates until your teacher reviews them.
            {test.questions.some((question) => question.requiresImage) && <span className="mt-2 block">Some questions require an image upload (JPEG, PNG, or WebP; up to 8 MB).</span>}
          </p>
          <button type="button" onClick={() => { setStartedAt(Date.now()); setRemaining(test.duration ? test.duration * 60 : null); setStarted(true); setError(""); }} className="mt-8 w-full rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-500 sm:w-auto">Start test</button>
        </section>
      </main>
    );
  }

  const question = test.questions[index];
  const answer = answers[question.id] ?? blankAnswer();
  const answeredCount = test.questions.filter((item) => {
    const current = answers[item.id];
    return Boolean(current?.selectedOptionIds.length || current?.textAnswer.trim() || current?.imageUrl);
  }).length;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-sm text-slate-600 dark:text-slate-400">{test.name} · Attempt {test.attempt}</p><h1 className="mt-1 text-xl font-bold sm:text-2xl">Question {question.sno} of {test.questions.length}</h1><p className="mt-1 text-xs text-slate-500" role="status">{draftStatus}</p></div>
          {remaining !== null && <p aria-live="polite" className={`rounded-xl px-4 py-2 font-mono text-lg font-bold ${remaining < 60 ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" : "bg-white text-slate-800 dark:bg-slate-900 dark:text-slate-200"}`}>{timeLabel(remaining)}</p>}
        </header>
        <div className="mb-5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${((index + 1) / test.questions.length) * 100}%` }} /></div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_220px]">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="flex items-center justify-between gap-3"><span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">{question.mark} {question.mark === 1 ? "mark" : "marks"}</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize text-slate-600 dark:bg-slate-800 dark:text-slate-300">{questionTypeLabel(question.type)}</span></div>
            <h2 className="mt-6 text-xl font-semibold leading-8 sm:text-2xl"><MathContent text={question.text} /></h2>
            {(question.type === "mcq_single" || question.type === "true_false") && <fieldset className="mt-7 space-y-3"><legend className="sr-only">Choose one answer</legend>{question.options.map((option) => <label key={option.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 hover:border-indigo-300 has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50 dark:border-slate-700 dark:has-[:checked]:bg-indigo-950/50"><input type="radio" name={`answer-${question.id}`} checked={answer.selectedOptionIds.includes(option.id)} onChange={() => updateAnswer(question.id, { selectedOptionIds: [option.id] })} className="mt-1 accent-indigo-600" /><MathContent text={option.text} className="flex-1" /></label>)}</fieldset>}
            {question.type === "mcq_multiple" && <fieldset className="mt-7 space-y-3"><legend className="mb-3 text-sm text-slate-600 dark:text-slate-400">Select all that apply.</legend>{question.options.map((option) => { const checked = answer.selectedOptionIds.includes(option.id); return <label key={option.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 hover:border-indigo-300 has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50 dark:border-slate-700 dark:has-[:checked]:bg-indigo-950/50"><input type="checkbox" checked={checked} onChange={() => updateAnswer(question.id, { selectedOptionIds: checked ? answer.selectedOptionIds.filter((id) => id !== option.id) : [...answer.selectedOptionIds, option.id] })} className="mt-1 accent-indigo-600" /><MathContent text={option.text} className="flex-1" /></label>; })}</fieldset>}
            {(question.type === "short_answer" || question.type === "long_answer") && <label className="mt-7 block"><span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Your answer</span><textarea value={answer.textAnswer} onChange={(event) => updateAnswer(question.id, { textAnswer: event.target.value })} rows={question.type === "long_answer" ? 9 : 4} maxLength={12000} className="w-full resize-y rounded-xl border border-slate-300 bg-white p-4 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100" placeholder="Type your answer here…" /></label>}
            {question.requiresImage && <div className="mt-6 rounded-2xl border border-dashed border-slate-300 p-5 dark:border-slate-700"><label className="block text-sm font-medium">Upload your answer image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading || submitting} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void uploadImage(question.id, file); }} className="mt-3 block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:font-semibold file:text-indigo-700 dark:file:bg-indigo-950 dark:file:text-indigo-300" /></label><p className="mt-2 text-xs text-slate-500">JPEG, PNG, or WebP. Maximum 8 MB. Upload completes before you can submit.</p>{uploading && <p className="mt-3 text-sm text-indigo-600" role="status">Uploading image…</p>}{answer.imageUrl && <div className="mt-4"><img src={answer.imageUrl} alt="Uploaded answer preview" className="max-h-72 rounded-xl border border-slate-200 object-contain dark:border-slate-700" /><button type="button" onClick={() => updateAnswer(question.id, { imageUrl: null })} className="mt-2 text-sm font-medium text-red-600 hover:underline dark:text-red-400">Remove image</button></div>}</div>}
            {uploadError && <p className="mt-4 text-sm text-red-600 dark:text-red-400" role="alert">{uploadError}</p>}
            {error && <p className="mt-4 text-sm text-red-600 dark:text-red-400" role="alert">{error}</p>}
            <div className="mt-8 flex flex-wrap justify-between gap-3">
              <button type="button" disabled={index === 0 || submitting} onClick={() => setIndex((value) => value - 1)} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold disabled:opacity-40 dark:border-slate-700">Previous</button>
              {index < test.questions.length - 1 ? <button type="button" onClick={() => setIndex((value) => value + 1)} className="rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-500">Next question</button> : <button type="button" disabled={submitting || uploading} onClick={() => setConfirmSubmit(true)} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">Review and submit</button>}
            </div>
          </section>
          <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-semibold">Question list</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{answeredCount} of {test.questions.length} answered</p>
            <div className="mt-4 grid grid-cols-5 gap-2 lg:grid-cols-4">{test.questions.map((item, questionIndex) => { const current = answers[item.id]; const hasAnswer = Boolean(current?.selectedOptionIds.length || current?.textAnswer.trim() || current?.imageUrl); return <button key={item.id} type="button" aria-label={`Go to question ${item.sno}${hasAnswer ? ", answered" : ", unanswered"}`} aria-current={questionIndex === index ? "step" : undefined} onClick={() => setIndex(questionIndex)} className={`grid size-10 place-items-center rounded-lg border text-sm font-semibold ${questionIndex === index ? "border-indigo-600 bg-indigo-600 text-white" : hasAnswer ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"}`}>{item.sno}</button>; })}</div>
            {confirmSubmit && <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-800 dark:bg-amber-950"><p className="font-semibold">Submit this attempt?</p><p className="mt-1 text-amber-800 dark:text-amber-200">{test.questions.length - answeredCount} unanswered question(s) will be submitted blank.</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={submitting} onClick={() => void submitTest()} className="rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white disabled:opacity-50">{submitting ? "Submitting…" : "Confirm submit"}</button><button type="button" disabled={submitting} onClick={() => setConfirmSubmit(false)} className="rounded-lg border border-slate-300 px-3 py-2 font-semibold dark:border-slate-700">Continue test</button></div></div>}
          </aside>
        </div>
      </div>
    </main>
  );
}

function MessageCard({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="grid min-h-screen place-items-center bg-slate-50 px-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100"><section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900"><h1 className="text-2xl font-bold">{title}</h1><div className="mt-3 text-slate-600 dark:text-slate-400">{children}</div></section></main>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800"><p className="text-xs uppercase text-slate-500">{label}</p><p className="mt-1 font-semibold">{value}</p></div>;
}

function Score({ label, score }: { label: string; score: string }) {
  return <div className="rounded-2xl bg-slate-50 p-5 dark:bg-slate-800"><p className="text-sm text-slate-600 dark:text-slate-400">{label}</p><p className="mt-1 text-3xl font-bold">{score}</p></div>;
}
