"use client";

import Image from "next/image";
import { readingTime } from "@/lib/publication";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Plus, Minus, Link2, Check } from "lucide-react";
import { issueNumber, issuePath, type Edition } from "@/lib/editions";

export function IssuePreview({ issue }: { issue: Edition }) {
  const [open, setOpen] = useState("");
  return (
    <section className="shell issue-preview" aria-label="Newsletter preview">
      <div className="section-heading">
        <h2>What’s inside</h2>
        <Link href={issuePath(issue)} className="archive-link">
          Read full issue
        </Link>
      </div>
      <div className="issue-spread">
        <Link href={issuePath(issue)} className="issue-art" aria-label={"Read " + issue.title}>
          <Image
            src={issue.cover?.src ?? "/dispatch/edition.svg"}
            width={issue.cover ? 1200 : 560}
            height={issue.cover ? 680 : 324}
            alt={issue.cover?.alt ?? ""}
          />
        </Link>
        <div className="issue-contents">
          <p className="issue-kicker">
            {issue.sample ? "Sample issue" : "Latest issue"} № {issueNumber(issue)} ·{" "}
            {readingTime(issue)}
          </p>
          <h3>
            <Link href={issuePath(issue)}>{issue.title}</Link>
          </h3>
          {issue.sections.map((section, i) => {
            const active = open === section.id;
            return (
              <div className="story-index" key={section.id}>
                <button
                  aria-expanded={active}
                  aria-controls={"preview-" + section.id}
                  onClick={() => setOpen(active ? "" : section.id)}
                >
                  <span>0{i + 1}</span>
                  {section.title}
                  {active ? <Minus size={16} /> : <Plus size={16} />}
                </button>
                <div id={"preview-" + section.id} hidden={!active}>
                  <p>{section.summary ?? section.paragraphs[0]}</p>
                  <Link href={issuePath(issue) + "#" + section.id}>
                    Read this section
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function CopyIssueLink({ label = "Issue link" }: { label?: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const shareUrl = () => location.origin + location.pathname;
  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl());
      setStatus("copied");
      setTimeout(() => setStatus("idle"), 2200);
    } catch {
      setStatus("manual");
    }
  }
  if (status === "manual")
    return (
      <input
        aria-label={label}
        className="field max-w-[160px]"
        readOnly
        onFocus={(e) => e.target.select()}
        value={shareUrl()}
      />
    );
  return (
    <button
      onClick={copy}
      aria-live="polite"
      className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-flame"
    >
      {status === "copied" ? (
        <>
          <Check size={15} />
          Copied
        </>
      ) : (
        <>
          <Link2 size={16} />
          Copy link
        </>
      )}
    </button>
  );
}
