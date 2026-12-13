"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { AlertCircle, ArrowRight, CheckCircle2, Github, Mail } from "lucide-react";

export function LoginClient({
  configured,
  nextPath,
  initialError,
}: {
  configured: boolean;
  nextPath: string;
  initialError?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup" | "magic">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(
    initialError ? "Authentication could not be completed. Please try again." : ""
  );

  const handleOAuth = async (provider: "github") => {
    if (!configured || busy) return;
    setError("");
    setBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: callbackUrl },
      });
      if (oauthErr) throw oauthErr;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "OAuth sign-in failed.");
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured || busy) return;
    setError("");
    setMessage("");
    setBusy(true);

    try {
      const supabase = createSupabaseBrowserClient();
      if (mode === "magic") {
        const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: callbackUrl },
        });
        if (otpErr) throw otpErr;
        setMessage("Check your inbox for your one-click sign-in link.");
      } else if (mode === "signup") {
        const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
        if (cleanUser.length < 3) {
          throw new Error("Username must be at least 3 letters, numbers, or underscores.");
        }
        const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
        const { error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: callbackUrl,
            data: { preferred_username: cleanUser, full_name: cleanUser },
          },
        });
        if (signUpErr) throw signUpErr;
        setMessage("Account created. Check your email to confirm and sign in.");
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        router.push(nextPath);
        router.refresh();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-line bg-surface p-6 sm:p-7 shadow-card space-y-6">
      <div className="space-y-1.5">
        <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-flame">
          Kyber Community
        </div>
        <h1 className="font-serif text-3xl text-ink">
          {mode === "signup" ? "Create your profile" : "Sign in to Kyber"}
        </h1>
        <p className="text-xs text-muted leading-relaxed">
          Reading remains open to everyone. Sign in to vote, comment, bookmark threads,
          and build verified community reputation.
        </p>
      </div>

      {!configured && (
        <div className="p-3.5 rounded-lg border border-line bg-surface-2 text-xs text-muted space-y-1">
          <div className="font-semibold text-ink">Supabase Auth Not Connected Yet</div>
          <p>
            Configure <code className="font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono text-[11px]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
            <code className="font-mono text-[11px]">.env.local</code> to enable live sign-in.
          </p>
        </div>
      )}

      {/* OAuth */}
      <button
        type="button"
        disabled={!configured || busy}
        onClick={() => handleOAuth("github")}
        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-ink text-canvas text-xs font-semibold hover:opacity-90 disabled:opacity-45 transition-opacity"
      >
        <Github className="w-4 h-4" />
        <span>Continue with GitHub</span>
      </button>

      <div className="relative flex items-center justify-center">
        <span className="border-t border-line w-full" />
        <span className="px-3 bg-surface font-mono text-[10px] uppercase tracking-wider text-subtle shrink-0">
          Or with email
        </span>
        <span className="border-t border-line w-full" />
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-surface-2 border border-line">
        {(
          [
            { key: "signin", label: "Password" },
            { key: "signup", label: "Sign up" },
            { key: "magic", label: "Magic link" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setMode(tab.key);
              setError("");
              setMessage("");
            }}
            className={cn(
              "py-1.5 rounded-md text-xs font-medium transition-colors",
              mode === tab.key
                ? "bg-surface text-ink font-semibold shadow-wire"
                : "text-muted hover:text-ink"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === "signup" && (
          <div className="space-y-1">
            <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Username
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={24}
              placeholder="priya_k"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
            />
          </div>
        )}

        <div className="space-y-1">
          <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
            Email
          </label>
          <input
            type="email"
            required
            placeholder="you@domain.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
          />
        </div>

        {mode !== "magic" && (
          <div className="space-y-1">
            <label className="font-mono text-[10px] font-semibold uppercase tracking-wider text-subtle">
              Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-ink"
            />
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 text-xs text-delta-down">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="flex items-start gap-2 text-xs text-delta-up">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={!configured || busy}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-flame text-white text-xs font-semibold hover:opacity-95 disabled:opacity-45 transition-opacity"
        >
          {mode === "magic" && <Mail className="w-3.5 h-3.5" />}
          <span>
            {busy
              ? "Working..."
              : mode === "magic"
                ? "Send Magic Link"
                : mode === "signup"
                  ? "Create Account"
                  : "Sign In"}
          </span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </form>

      <div className="pt-2 border-t border-line text-center">
        <Link href="/" className="text-xs text-muted hover:text-ink">
          ← Continue reading anonymously
        </Link>
      </div>
    </div>
  );
}
