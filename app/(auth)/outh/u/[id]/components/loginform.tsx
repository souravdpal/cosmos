"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { login, sendOtp } from "@/actions/outh";
import { safeReturnTo } from "@/lib/auth/return-to";

export default function LoginForm({ onSwitchToRegister }: { onSwitchToRegister: () => void }) {
  // `identifier` is an email address OR a username
  const [formData, setFormData] = useState({ identifier: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);
    const returnTo = safeReturnTo(new URLSearchParams(window.location.search).get("returnTo"), window.location.origin);

    try {
      const res = await login(formData.identifier, formData.password);

      if (res.ok) {
        router.replace(returnTo);
        router.refresh();
        return;
      }

      // Account exists but email not verified: send a fresh code, then go verify.
      // The server returns the email (only after the password was correct), because the user may have typed a username.
      if (res.status === 403) {
        if (!res.email) {
          setError("Your email isn't verified, but we couldn't send a code. Please try again.");
          return;
        }
        const otp = await sendOtp(res.email, "vemail");
        if (!otp.ok) {
          setError(otp.message ?? "Could not send code");
          return;
        }
        router.push(`/outh/u/email/verify?m=${encodeURIComponent(res.email)}&returnTo=${encodeURIComponent(returnTo)}`);
        return;
      }

      setError(res.err ?? "Something went wrong");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 text-zinc-900 shadow-xl dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
      <h2 className="text-2xl font-bold mb-2">Welcome back</h2>
      <p className="mb-6 text-sm text-zinc-500 dark:text-zinc-400">Enter your credentials to access your account</p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">Email or Username</label>
          <input
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="name@example.com or username"
            value={formData.identifier}
            onChange={(e) => {
              setFormData({ ...formData, identifier: e.target.value });
              setError("");
            }}
            className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">Password</label>
          <input
            type="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            value={formData.password}
            onChange={(e) => {
              setFormData({ ...formData, password: e.target.value });
              setError("");
            }}
            className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 mt-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm rounded-lg transition-colors disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign In"}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
        Don&apos;t have an account?{" "}
        <button onClick={onSwitchToRegister} type="button" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
          Sign Up
        </button>
      </p>
    </div>
  );
}
