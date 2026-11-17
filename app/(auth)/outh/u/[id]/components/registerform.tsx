"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { checkUsername, registerUser, sendOtp } from "@/actions/outh";
import { filterUsernameInput, USERNAME_MIN, validateUsername } from "@/lib/Username";

type UsernameState = { status: "idle" | "checking" | "ok" | "bad"; message: string };

export default function RegisterForm({ onSwitchToLogin }: { onSwitchToLogin: () => void }) {
  const [formData, setFormData] = useState({ name: "", username: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uState, setUState] = useState<UsernameState>({ status: "idle", message: "" });
  const router = useRouter();

  // Live username check: validate locally first, then ask the server once the user stops typing.
  useEffect(() => {
    const u = formData.username;
    if (u.length < USERNAME_MIN) {
      setUState({ status: "idle", message: "" });
      return;
    }
    const problem = validateUsername(u);
    if (problem) {
      setUState({ status: "bad", message: problem });
      return;
    }
    setUState({ status: "checking", message: "Checking…" });
    let cancelled = false; // ignore answers that arrive after the user typed something else
    const t = setTimeout(async () => {
      try {
        const r = await checkUsername(u);
        if (!cancelled) setUState({ status: r.available ? "ok" : "bad", message: r.message });
      } catch {
        if (!cancelled) setUState({ status: "idle", message: "" });
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [formData.username]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);

    try {
      const res = await registerUser(formData);
      if (!res.ok) {
        // The server is the final judge, e.g. someone grabbed the name a second ago
        if (res.field === "username") setUState({ status: "bad", message: res.error ?? "Username unavailable" });
        else setError(res.error ?? "Registration failed");
        return;
      }

      // Send the code once, here, before leaving the page
      const otp = await sendOtp(formData.email, "vemail");
      if (!otp.ok) {
        setError(otp.message ?? "Could not send code");
        return;
      }

      router.push(`/outh/u/email/verify?m=${encodeURIComponent(formData.email)}`);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500";
  const usernameColor =
    uState.status === "ok" ? "text-emerald-400" : uState.status === "bad" ? "text-red-400" : "text-zinc-500";

  return (
    <div className="w-full max-w-md p-8 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-xl text-zinc-100">
      <h2 className="text-2xl font-bold mb-2">Create an account</h2>
      <p className="text-sm text-zinc-400 mb-6">Enter your details below to get started</p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">Full Name</label>
          <input
            type="text"
            required
            placeholder="John Doe"
            value={formData.name}
            onChange={(e) => {
              setFormData({ ...formData, name: e.target.value });
              setError("");
            }}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">Username</label>
          <input
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={32}
            placeholder="john_doe"
            value={formData.username}
            onChange={(e) => {
              setFormData({ ...formData, username: filterUsernameInput(e.target.value) });
              setError("");
            }}
            className={inputClass}
          />
          <p className={`mt-1 text-xs ${usernameColor}`}>
            {uState.message || "3–32 characters: letters, numbers, . _ -  (your teacher uses this to give you tests)"}
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">Email Address</label>
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="name@example.com"
            value={formData.email}
            onChange={(e) => {
              setFormData({ ...formData, email: e.target.value });
              setError("");
            }}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">Password</label>
          <input
            type="password"
            required
            autoComplete="new-password"
            placeholder="••••••••"
            value={formData.password}
            onChange={(e) => {
              setFormData({ ...formData, password: e.target.value });
              setError("");
            }}
            className={inputClass}
          />
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={loading || uState.status === "bad" || uState.status === "checking"}
          className="w-full py-2.5 mt-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm rounded-lg transition-colors disabled:opacity-50"
        >
          {loading ? "Creating account…" : "Sign Up"}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-zinc-400">
        Already have an account?{" "}
        <button onClick={onSwitchToLogin} type="button" className="text-indigo-400 hover:underline font-medium">
          Sign In
        </button>
      </p>
    </div>
  );
}