"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { sendOtp, verifyOtp } from "@/actions/outh";
import { safeReturnTo } from "@/lib/auth/return-to";

const LENGTH = 4; // must match backend code length
const COOLDOWN = 60;
const PURPOSE = "vemail";

type ActionRes = { ok: boolean; status?: number; err?: string; message?: string };

function OtpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("m") ?? "";
  const returnTo = safeReturnTo(searchParams.get("returnTo"), typeof window === "undefined" ? "" : window.location.origin);

  const [digits, setDigits] = useState<string[]>(Array(LENGTH).fill(""));
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [locked, setLocked] = useState(false); // backend returned 429
  const [cooldown, setCooldown] = useState(0);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const firstSendDone = useRef(false);

  // resend countdown
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // send the first code when the page opens
  useEffect(() => {
    if (!email || firstSendDone.current) return;
    firstSendDone.current = true; // stops the dev-mode double send (React Strict Mode)

    const storageKey = `cosmos:otp-auto-send:${email.trim().toLowerCase()}`;
    let sentAt = 0;
    try { sentAt = Number(sessionStorage.getItem(storageKey) ?? 0); } catch { /* Storage may be disabled. */ }
    const wait = Math.max(0, COOLDOWN - Math.floor((Date.now() - sentAt) / 1000));
    if (sentAt && wait > 0) {
      setCooldown(wait);
      setInfo("A verification code was just sent. Check your inbox.");
      return;
    }
    try { sessionStorage.setItem(storageKey, String(Date.now())); } catch { /* The component ref still de-duplicates this mount. */ }

    (async () => {
      try {
        const res: ActionRes = await sendOtp(email, PURPOSE);
        if (res.ok) {
          setCooldown(COOLDOWN);
          setInfo("Code sent. Check your inbox.");
        } else {
          try { sessionStorage.removeItem(storageKey); } catch { /* Storage may be disabled. */ }
          if (res.status === 429) setLocked(true);
          setError(res.message ?? "Could not send code");
        }
      } catch {
        sessionStorage.removeItem(storageKey);
        setError("Network error. Please try again.");
      }
    })();
  }, [email]);

  const resetInputs = () => {
    setDigits(Array(LENGTH).fill(""));
    refs.current[0]?.focus();
  };

  const handleChange = (i: number, value: string) => {
    const d = value.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[i] = d;
    setDigits(next);
    setError("");
    if (d && i < LENGTH - 1) refs.current[i + 1]?.focus();
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, LENGTH);
    if (!text) return;
    const next = Array(LENGTH).fill("");
    text.split("").forEach((ch, idx) => (next[idx] = ch));
    setDigits(next);
    refs.current[Math.min(text.length, LENGTH - 1)]?.focus();
  };

  const handleVerify = async () => {
    if (!email) return setError("Missing email. Go back and try again.");
    const code = digits.join("");
    if (code.length < LENGTH) return setError(`Enter all ${LENGTH} digits`);

    setLoading(true);
    setInfo("");
    try {
      const res: ActionRes = await verifyOtp(email, code, PURPOSE);

      if (res.ok) {
        setVerified(true);
        setTimeout(() => router.replace(returnTo), 1200);
        return;
      }

      if (res.status === 429) setLocked(true);
      setError(res.err ?? "Something went wrong");
      resetInputs();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) return setError("Missing email. Go back and try again.");
    setError("");
    setInfo("");
    try {
      const res: ActionRes = await sendOtp(email, PURPOSE);

      if (res.ok) {
        try { sessionStorage.setItem(`cosmos:otp-auto-send:${email.trim().toLowerCase()}`, String(Date.now())); } catch { /* Storage may be disabled. */ }
        setCooldown(COOLDOWN);
        setInfo("New code sent.");
        resetInputs();
        return;
      }

      if (res.status === 429) setLocked(true);
      setError(res.message ?? "Could not resend");
    } catch {
      setError("Network error. Please try again.");
    }
  };

  if (verified) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-500/20 text-2xl text-green-400">
          ✓
        </div>
        <h1 className="text-xl font-semibold">Email verified</h1>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">Redirecting you…</p>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-center text-2xl font-semibold">Verify your email</h1>
      <p className="mt-2 text-center text-sm text-neutral-600 dark:text-neutral-400">
        We sent a {LENGTH}-digit code to
        <br />
        <span className="text-neutral-800 dark:text-neutral-200">{email || "your email"}</span>
      </p>

      <div className="mt-6 flex justify-center gap-2">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={d}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            onPaste={handlePaste}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            maxLength={1}
            autoFocus={i === 0}
            disabled={locked}
            className="h-12 w-11 rounded-lg border border-neutral-300 bg-white text-center text-xl font-semibold text-neutral-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
        ))}
      </div>

      {error && <p className="mt-3 text-center text-sm text-red-600 dark:text-red-400">{error}</p>}
      {!error && info && <p className="mt-3 text-center text-sm text-green-600 dark:text-green-400">{info}</p>}

      <button
        onClick={handleVerify}
        disabled={loading || locked}
        className="mt-6 w-full rounded-lg bg-blue-600 py-2.5 font-medium transition hover:bg-blue-500 disabled:opacity-50"
      >
        {loading ? "Verifying…" : locked ? "Locked" : "Verify"}
      </button>

      <p className="mt-4 text-center text-sm text-neutral-600 dark:text-neutral-400">
        Didn&apos;t get it?{" "}
        <button
          onClick={handleResend}
          disabled={cooldown > 0 || locked}
          className="text-blue-600 hover:underline disabled:cursor-not-allowed disabled:text-neutral-500 disabled:no-underline dark:text-blue-400"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </button>
      </p>
    </>
  );
}

export default function Page() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 text-neutral-900 dark:bg-neutral-950 dark:text-white">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-8 dark:border-neutral-800 dark:bg-neutral-900/60">
        <Suspense fallback={<p className="text-center text-neutral-600 dark:text-neutral-400">Loading…</p>}>
          <OtpForm />
        </Suspense>
      </div>
    </main>
  );
}
