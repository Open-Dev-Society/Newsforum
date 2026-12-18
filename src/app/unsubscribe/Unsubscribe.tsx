"use client";
import { SITE_CONFIG } from "@/lib/constants";
import { useState } from "react";
export function Unsubscribe({ token }: { token?: string }) {
  const [feedback, setFeedback] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error" | "invalid">("idle");
  if (state === "done")
    return (
      <p role="status">
        You’ve unsubscribed from {SITE_CONFIG.newsletterName}. You won’t receive future issues.
      </p>
    );
  if (!token || !/^[a-f0-9]{64}$/.test(token) || state === "invalid")
    return <p>This link is invalid. Use the unsubscribe link in your most recent email.</p>;
  async function unsubscribe() {
    setState("saving");
    try {
      const res = await fetch("/api/unsubscribe?token=" + token, {
        method: "POST",
        body: new URLSearchParams({ "List-Unsubscribe": "One-Click", feedback }),
      });
      setState(res.ok ? "done" : res.status === 404 ? "invalid" : "error");
    } catch {
      setState("error");
    }
  }
  return (
    <>
      <p>
        Stop receiving {SITE_CONFIG.newsletterName} from {SITE_CONFIG.name}?
      </p>
      {state === "error" && <p role="alert">We couldn’t save your preference. Try again.</p>}
      <label className="block my-4 text-sm">
        What could we improve? (optional)
        <input
          value={feedback}
          maxLength={300}
          onChange={(e) => setFeedback(e.target.value)}
          className="field block mt-2 w-full"
        />
      </label>
      <button className="primary-button" disabled={state === "saving"} onClick={unsubscribe}>
        {state === "saving" ? "Saving…" : "Unsubscribe"}
      </button>
    </>
  );
}
