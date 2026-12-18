"use client";
import { rememberCampaign } from "@/lib/acquisition";
import { SITE_CONFIG } from "@/lib/constants";

import Link from "next/link";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { CheckCircle2, Mail, ArrowRight } from "lucide-react";

export function SignupForm() {
  const [status, setStatus] = useState<"idle" | "saving" | "success">("idle");
  const [error, setError] = useState("");
  async function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    const visit = new URLSearchParams(location.search);
    let ref = visit.get("ref");
    const section = location.pathname.split("/")[1];
    const source =
      rememberCampaign(visit) ||
      (["newsletter", "feed", "forum", "story", "agents"].includes(section) ? section : "website");
    try {
      ref = sessionStorage.getItem("dispatch:referral") || ref;
    } catch {}
    setError("");
    setStatus("saving");
    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source, ref }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Please try again.");
      setStatus("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t subscribe. Please try again.");
      setStatus("idle");
    }
  }
  if (status === "success")
    return (
      <p className="signup-success" role="status">
        <CheckCircle2 size={20} />
        Thanks for signing up. We’ll respect your existing email preferences.
      </p>
    );
  return (
    <form onSubmit={subscribe}>
      <div className="signup-field">
        <Mail aria-hidden size={19} strokeWidth={1.7} />
        <input
          type="email"
          required
          autoComplete="email"
          name="email"
          maxLength={254}
          placeholder="Email address"
          data-initial-focus
          aria-label="Email address"
        />
        <button type="submit" disabled={status === "saving"}>
          {status === "saving" ? "Subscribing…" : "Subscribe free"}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-delta-down">
          {error}
        </p>
      )}
    </form>
  );
}

export function NewsletterCard({ onSponsor }: { onSponsor?: () => void }) {
  return (
    <section className="mailing-block">
      <h2>Get {SITE_CONFIG.newsletterName}</h2>
      <p>
        Get the week’s biggest tech stories, a deep dive into how one works and a practical example
        you can run. Free every Friday.
      </p>
      <SignupForm />
      <Link href="/sponsor" onClick={onSponsor}>
        Sponsor the newsletter
      </Link>
    </section>
  );
}

export function WeeklySignup() {
  return (
    <section className="weekly-signup" aria-label="Weekly newsletter">
      <div>
        <div className="weekly-title">
          <h2>{SITE_CONFIG.newsletterName}</h2>
          <Image src="/dispatch/airmail.svg" alt="" width={96} height={61} />
        </div>
        <p>
          The week in AI, software and open source, with one story explained in depth. Free every
          Friday.
        </p>
      </div>
      <SignupForm />
      <Link href="/newsletter">Browse the newsletter&nbsp;<ArrowRight aria-hidden="true" size={16} className="inline-block shrink-0 align-[-0.15em]" /></Link>
    </section>
  );
}
