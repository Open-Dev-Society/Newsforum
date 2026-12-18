import { expect, it } from "vitest";
import { firstIssue } from "@/newsletter/first-issue";
import { senderDraft } from "@/newsletter/sender";

const deliverable = { ...firstIssue, sample: false };
const site = "https://news.example.org";

it("exports a public Sender campaign with exactly one recipient-specific opt-out", () => {
  const { html } = senderDraft(deliverable, site, "123 Paper & Post <Suite 1>");
  expect(html.match(/href="{{unsubscribe_link}}"/g)).toHaveLength(1);
  expect(html).toContain(site + "/newsletter/" + firstIssue.slug);
  expect(html).toContain("123 Paper &amp; Post &lt;Suite 1&gt;");
  expect(html).not.toMatch(/sender-template|localhost:3000|unsubscribe\?token=|DRAFT/);
  expect(senderDraft(deliverable, site).html).toContain("DRAFT");
});

it("rejects demo placements, samples and local campaigns", () => {
  expect(() => senderDraft({ ...firstIssue, sample: true }, site)).toThrow();
  expect(() => senderDraft({ ...deliverable, sponsorPreview: "all" }, site)).toThrow();
  expect(() => senderDraft(deliverable, "http://localhost:3000")).toThrow();
});
