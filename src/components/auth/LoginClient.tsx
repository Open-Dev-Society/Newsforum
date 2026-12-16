"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { AlertCircle, ArrowRight, CheckCircle2, Github, Mail } from "lucide-react";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function formatInitialAuthError(raw?: string): string {
  if (!raw) return "";
  if (raw === "auth_callback_unavailable" || raw === "auth_callback_error") {
    return "Authentication callback could not be completed. Please try again.";
  }
  if (raw === "auth_exchange_failed") {
    return "Your sign-in session expired or was cancelled. Please try again.";
  }
  if (/provider is not enabled|unsupported provider/i.test(raw)) {
    return "Google OAuth provider is not enabled yet in Supabase Authentication settings. Use Email sign-up below or enable Google in Supabase.";
  }
  return raw;
}

export function LoginClient({
  configured,
  nextPath,
  initialMode = "signin",
  initialError,
}: {
  configured: boolean;
  nextPath: string;
  initialMode?: "signin" | "signup" | "magic";
  initialError?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup" | "magic">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busyProvider, setBusyProvider] = useState<"google" | "github" | "email" | null>(
    null
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState(() => formatInitialAuthError(initialError));

  const handleOAuth = async (provider: "google" | "github") => {
    if (!configured || busyProvider) return;
    setError("");
    setMessage("");
    setBusyProvider(provider);
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: callbackUrl,
          ...(provider === "google"
            ? { queryParams: { access_type: "offline", prompt: "select_account" } }
            : {}),
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "OAuth sign-in failed.";
      setError(formatInitialAuthError(msg));
      setBusyProvider(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured || busyProvider) return;
    setError("");
    setMessage("");
    setBusyProvider("email");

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
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: callbackUrl,
            data: { preferred_username: cleanUser, full_name: cleanUser },
          },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }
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
      setBusyProvider(null);
    }
  };

  const isBusy = busyProvider !== null;

  return (
    <div className="rounded-xl border border-line bg-surface p-6 sm:p-7 shadow-card space-y-6">
      <div className="space-y-1.5">
        <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-flame">
          Dear Localhost Community
        </div>
        <h1 className="font-serif text-3xl text-ink">
          {mode === "signup" ? "Create your Dear Localhost account" : "Sign in to Dear Localhost"}
        </h1>
        <p className="text-xs text-muted leading-relaxed">
          Reading remains open to everyone. Sign up with Google or email to vote, comment,
          bookmark threads, and build verified community reputation.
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

      {/* Social OAuth Options */}
      <div className="space-y-2.5">
        <button
          type="button"
          disabled={!configured || isBusy}
          onClick={() => handleOAuth("google")}
          className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-full border border-line bg-canvas text-ink text-xs font-semibold hover:border-line-strong hover:bg-surface-2 disabled:opacity-45 transition-colors shadow-wire"
        >
          <GoogleIcon />
          <span>
            {busyProvider === "google"
              ? "Connecting to Google..."
              : mode === "signup"
                ? "Sign up with Google"
                : "Continue with Google"}
          </span>
        </button>

        <button
          type="button"
          disabled={!configured || isBusy}
          onClick={() => handleOAuth("github")}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-ink text-canvas text-xs font-semibold hover:opacity-90 disabled:opacity-45 transition-opacity"
        >
          <Github className="w-4 h-4" />
          <span>
            {busyProvider === "github"
              ? "Connecting to GitHub..."
              : mode === "signup"
                ? "Sign up with GitHub"
                : "Continue with GitHub"}
          </span>
        </button>
      </div>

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
            { key: "signin", label: "Sign in" },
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
          <div className="flex items-start gap-2 rounded-md border border-red-500/25 bg-red-500/5 p-2.5 text-xs text-delta-down">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="flex items-start gap-2 rounded-md border border-emerald-500/25 bg-emerald-500/5 p-2.5 text-xs text-delta-up">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={!configured || isBusy}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-flame text-white text-xs font-semibold hover:opacity-95 disabled:opacity-45 transition-opacity"
        >
          {mode === "magic" && <Mail className="w-3.5 h-3.5" />}
          <span>
            {busyProvider === "email"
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

      <div className="pt-2 border-t border-line flex items-center justify-between text-xs text-muted">
        <Link href="/" className="hover:text-ink transition-colors">
          ← Browse without signing in
        </Link>
        <button
          type="button"
          onClick={() => {
            setMode((m) => (m === "signup" ? "signin" : "signup"));
            setError("");
            setMessage("");
          }}
          className="font-medium text-flame hover:underline"
        >
          {mode === "signup" ? "Have an account?" : "Need an account?"}
        </button>
      </div>
    </div>
  );
}
