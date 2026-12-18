"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, Check, CheckCircle2, ArrowRight, Minus, Mail, ArrowUp } from "lucide-react";
import { SITE_CONFIG } from "@/lib/constants";
import { issuePath, type Edition, type Placement } from "@/lib/editions";
import {
  dollars,
  packages,
  rate,
  seriesDiscount,
  type Run,
  type SponsorPackage,
} from "@/lib/sponsorship";
import { SponsorSlot } from "./Placement";

function Diagram({ id }: { id: SponsorPackage["id"] }) {
  return (
    <svg
      aria-hidden="true"
      width="44"
      height="54"
      viewBox="0 0 44 54"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="39" height="48" rx="4" fill="currentColor" />
      <rect className="diagram-page" x="1" y="2" width="39" height="48" rx="4" />
      <path d="M7 8H26M7 23H34M7 27H24M7 42H33" strokeLinecap="round" />
      <rect
        x="7"
        y="12"
        width="27"
        height="7"
        rx="1"
        fill={id === "featured" ? "none" : "#ff7839"}
      />
      <rect x="7" y="31" width="27" height="7" rx="1" fill={id === "title" ? "none" : "#ff7839"} />
    </svg>
  );
}

const features: { name: string; value: (p: SponsorPackage) => boolean | string }[] = [
  { name: "Sponsor messages per issue", value: (p) => (p.top && p.afterLead ? "2" : "1") },
  { name: "“Presented by” credit", value: (p) => p.top },
  { name: "Before the lead story", value: (p) => p.top },
  { name: "After the lead story", value: (p) => p.afterLead },
  { name: "Category exclusivity", value: (p) => p.top },
  { name: "Only sponsor in the issue", value: (p) => p.id === "exclusive" },
  { name: "Email and web archive", value: () => true },
  { name: "Copy review and send count", value: () => true },
];

function Comparison({
  run,
  plan,
  disabled,
  choose,
}: {
  run: Run;
  plan: SponsorPackage;
  disabled: boolean;
  choose: (item: SponsorPackage) => void;
}) {
  return (
    <div className="compare-frame">
      <table className="compare-table">
        <caption className="sr-only">
          Sponsorship benefits and rates in US dollars for{" "}
          {run === "four" ? "four issues" : "one issue"}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="compare-kicker">Rates in USD</span>
              <span className="compare-term">{run === "four" ? "Four Fridays" : "One Friday"}</span>
              <span className="compare-hint">
                {run === "four"
                  ? "Save " + seriesDiscount + "% on each placement."
                  : "Choose a plan to preview it in the newsletter."}
              </span>
            </th>
            {packages.map((item) => (
              <th scope="col" key={item.id} data-selected={plan.id === item.id}>
                <div className="compare-name">
                  <Diagram id={item.id} />
                  <span>{item.name}</span>
                </div>
                <div className="plan-price">
                  <strong>{dollars(rate(item, run))}</strong>
                  <small>{run === "four" ? "for 4 issues" : "per issue"}</small>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {features.map((row) => (
            <tr key={row.name}>
              <th scope="row">{row.name}</th>
              {packages.map((item) => {
                const value = row.value(item);
                return (
                  <td key={item.id} data-selected={plan.id === item.id}>
                    {typeof value === "string" ? (
                      value
                    ) : value ? (
                      <>
                        <Check aria-hidden="true" size={17} strokeWidth={2.4} />
                        <span className="sr-only">Included</span>
                      </>
                    ) : (
                      <>
                        <Minus aria-hidden="true" size={15} />
                        <span className="sr-only">Not included</span>
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">
              <span className="compare-action-label">See the placement</span>
            </th>
            {packages.map((item) => (
              <td className={"plan-" + item.id} key={item.id} data-selected={plan.id === item.id}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => choose(item)}
                  aria-label={"Preview " + item.name + " placement"}
                >
                  Preview <span>placement</span>
                  <ArrowDown size={15} />
                </button>
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function Preview({
  plan,
  placement,
  issue,
}: {
  plan: SponsorPackage;
  placement: Placement;
  issue: Edition;
}) {
  return (
    <aside id="placement-preview" className="partner-preview" aria-label="Placement preview">
      <div className="preview-caption">
        <h3>
          <Mail size={17} /> Live preview
        </h3>
        <span>{plan.name}</span>
      </div>
      <div className="preview-paper">
        <div className="preview-masthead">
          <div>
            <span className="preview-publication">Dear Localhost</span>
            <h3>
              {SITE_CONFIG.newsletterName}
              <span>.</span>
            </h3>
          </div>
          <Image src="/dispatch/airmail.svg" width={91} height={58} alt="" />
        </div>
        {plan.top && (
          <p className="preview-credit">
            Presented by <strong>{placement.company}</strong>
          </p>
        )}
        {plan.top && <SponsorSlot top preview placement={placement} />}
        <div className="preview-story">
          <div>01 &nbsp; / &nbsp; {issue.sections[0].label}</div>
          <h3>{issue.sections[0].title}</h3>
          <p>{issue.intro}</p>
        </div>
        {plan.afterLead && (
          <SponsorSlot
            preview
            placement={
              plan.id === "exclusive"
                ? {
                    ...placement,
                    copy: "Use your second spot for a follow-up offer or another use case. We’ll finalize it with you.",
                  }
                : placement
            }
          />
        )}
        <p className="preview-next">02 &nbsp; / &nbsp; {issue.sections[1]?.label}</p>
      </div>
      <a className="brief-jump" href="#campaign-form">
        Edit campaign brief <ArrowDown size={15} />
      </a>
      <a
        className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-flame hover:underline"
        href={
          issuePath(issue) +
          "?sponsors=" +
          plan.id +
          (plan.top ? "#title-sponsorship" : "#sponsorship")
        }
      >
        See {plan.name} in the full issue <ArrowRight size={15} />
      </a>
      <p className="preview-note">Sample layout. You approve the final copy and links.</p>
    </aside>
  );
}

export function SponsorForm({ issue, initialPlan }: { issue: Edition; initialPlan?: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [plan, setPlan] = useState<SponsorPackage>(
    packages.find((p) => p.id === initialPlan) ?? packages[1],
  );
  const [run, setRun] = useState<Run>("single");
  const [company, setCompany] = useState("");
  const [copy, setCopy] = useState("");
  const [label, setLabel] = useState("");
  const [state, setState] = useState<"ready" | "saving" | "done">("ready");
  const [error, setError] = useState("");
  const section = useRef<HTMLElement>(null);
  const saving = state === "saving";
  const placement = {
    company: company.trim() || "Your company",
    copy:
      copy.trim() ||
      "Introduce your product with one problem it solves. Your draft will appear here as you type.",
    label: label.trim() || "Try the demo",
    url: "",
  };
  function showCampaign() {
    // Wait for the new preview height before positioning the mobile viewport.
    section.current?.focus({ preventScroll: true });
    requestAnimationFrame(() => {
      if (document.activeElement === section.current) {
        section.current?.scrollIntoView({ block: "start" });
      }
    });
  }
  function choose(item: SponsorPackage) {
    if (state === "done") {
      setState("ready");
      setCompany("");
      setCopy("");
      setLabel("");
    }
    setPlan(item);
    showCampaign();
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setState("saving");
    try {
      const res = await fetch("/api/sponsor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      setState("done");
      showCampaign();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Couldn’t submit your request. Please try again.",
      );
      setState("ready");
    }
  }
  return (
    <>
      <section id="placements" className="partner-options">
        <div className="partner-heading">
          <h2>Compare placements</h2>
          <div className="partner-period" role="group" aria-label="Campaign length">
            <button
              disabled={!ready || saving}
              aria-pressed={run === "single"}
              onClick={() => setRun("single")}
            >
              One issue
            </button>
            <button
              disabled={!ready || saving}
              aria-pressed={run === "four"}
              onClick={() => setRun("four")}
            >
              Four Fridays <span>−{seriesDiscount}%</span>
            </button>
          </div>
        </div>
        <Comparison plan={plan} run={run} choose={choose} disabled={!ready || saving} />
        <p className="partner-terms">
          Each message includes up to 280 characters and one link. Category exclusivity keeps direct
          competitors out of your issue.
        </p>
      </section>
      <section
        className="partner-brief"
        id="campaign"
        tabIndex={-1}
        ref={section}
        aria-labelledby="brief-title"
      >
        {state === "done" ? (
          <div className="partner-received" role="status">
            <CheckCircle2 className="text-flame" size={30} />
            <h2 id="brief-title">Inquiry received</h2>
            <p>
              We’ve saved your brief for Open Dev Society. We’ll follow up by email to confirm
              availability, pricing and copy. No dates have been reserved.
            </p>
          </div>
        ) : (
          <>
            <div className="campaign-heading">
              <div>
                <h2 id="brief-title">Plan your campaign</h2>
                <p>
                  Include your preferred Fridays in the brief. We’ll confirm availability by email.
                </p>
              </div>
              <div className="brief-quote" aria-live="polite">
                <div>
                  <span>{plan.name}</span>
                  <small>{run === "four" ? "Four Fridays" : "One Friday"}</small>
                </div>
                <strong>
                  {dollars(rate(plan, run))} <span>USD</span>
                </strong>
              </div>
            </div>
            <form id="campaign-form" onSubmit={submit}>
              <fieldset className="brief-fields" disabled={!ready || saving}>
                <legend>Campaign details</legend>
                <div className="brief-pair">
                  <label>
                    Placement
                    <select
                      name="placement"
                      className="field"
                      value={plan.id}
                      onChange={(e) => setPlan(packages.find((p) => p.id === e.target.value)!)}
                    >
                      {packages.map((item) => (
                        <option value={item.id} key={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Campaign length
                    <select
                      name="run"
                      className="field"
                      value={run}
                      onChange={(e) => setRun(e.target.value as Run)}
                    >
                      <option value="single">One issue</option>
                      <option value="four">Four Fridays (−{seriesDiscount}%)</option>
                    </select>
                  </label>
                </div>
                <div className="brief-pair">
                  <label>
                    Company or project
                    <input
                      required
                      className="field"
                      name="company"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      maxLength={120}
                      placeholder="Your company"
                      autoComplete="organization"
                    />
                  </label>
                  <label>
                    Work email
                    <input
                      required
                      className="field"
                      name="email"
                      type="email"
                      maxLength={254}
                      autoComplete="email"
                      placeholder="you@company.com"
                    />
                  </label>
                </div>
                <label>
                  Campaign brief
                  <textarea
                    name="brief"
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={3}
                    className="field"
                    placeholder="What are you launching? Tell us your goals, audience and preferred Fridays."
                  />
                </label>
              </fieldset>
              <fieldset className="brief-fields brief-draft" disabled={!ready || saving}>
                <legend>
                  Your placement <span>Optional</span>
                </legend>
                <label>
                  Sponsor copy
                  <textarea
                    name="copy"
                    maxLength={280}
                    rows={3}
                    placeholder="What can developers do with your product?"
                    className="field"
                    value={copy}
                    onChange={(e) => setCopy(e.target.value)}
                  />
                  <span className="mt-1 block text-right text-xs">{copy.length} / 280</span>
                </label>
                <div className="brief-pair">
                  <label>
                    Link text
                    <input
                      className="field"
                      name="label"
                      maxLength={45}
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="Try the demo"
                    />
                  </label>
                  <label>
                    Destination URL
                    <input
                      className="field"
                      type="url"
                      name="url"
                      maxLength={500}
                      placeholder="https://example.com"
                    />
                  </label>
                </div>
              </fieldset>
              <a className="brief-jump" href="#placement-preview">
                See live preview <ArrowUp size={15} />
              </a>
              {error && (
                <p role="alert" className="mt-4 text-sm text-delta-down">
                  {error}
                </p>
              )}
              <button className="primary-button" disabled={!ready || saving}>
                {saving ? "Sending…" : "Send sponsorship inquiry"}
                <ArrowRight size={16} />
              </button>
              <p className="brief-note">No payment or commitment required.</p>
            </form>
            <Preview plan={plan} placement={placement} issue={issue} />
          </>
        )}
      </section>
    </>
  );
}
