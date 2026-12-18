import { previewIssue } from "@/lib/sponsor-preview";
import { firstIssue } from "./first-issue";
import { launchCheck, launchCutoff, publicOrigin } from "./launch";
import { loadEnvConfig } from "@next/env";
import { senderDraft } from "./sender";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mailer } from "./provider";
import { editions } from "@/lib/editions";
import { renderIssue } from "./message";
import { sponsorReport } from "./sponsor-report";
import { deliver } from "./deliver";

async function main() {
  loadEnvConfig(process.cwd());
  const [command = "preview", slug] = process.argv.slice(2);
  if (command === "sponsors") {
    console.log(await sponsorReport(slug));
    return;
  }
  const issue = slug ? [firstIssue, ...editions].find((entry) => entry.slug === slug) : firstIssue;
  if (!issue) throw new Error("Unknown issue slug.");
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  if (command === "sender") {
    const config = existsSync("wrangler.json") ? "wrangler.json" : "wrangler.example.json";
    const worker = JSON.parse(readFileSync(config, "utf8"));
    const site = publicOrigin(origin) ? origin : worker.vars.NEXT_PUBLIC_SITE_URL;
    const draft = senderDraft(issue, site, process.env.PRESS_POSTAL_ADDRESS);
    const file = "data/" + issue.slug + "-sender.html";
    mkdirSync("data", { recursive: true });
    writeFileSync(file, draft.html);
    console.log("Sender draft saved to " + file + " — " + draft.subject);
    console.log("Check the postal address, published issue URL and unsubscribe link before sending.");
    console.log("No recipients exported and no email sent.");
    return;
  }
  if (command === "check") {
    if (!(await launchCheck(origin))) process.exitCode = 1;
    return;
  }
  if (command === "test" && slug === firstIssue.slug) {
    if (issue.sample) throw Error("Sample issues cannot be sent.");
    const to = process.env.PRESS_TEST_TO?.trim();
    if (!to || !/^([^\s@,;<>]+)@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to) || !publicOrigin(origin))
      throw Error("Set a single PRESS_TEST_TO address and a public HTTPS origin.");
    const msg = renderIssue(issue, origin, "preview");
    await mailer()(to, { ...msg, subject: "[TEST] " + msg.subject });
    console.log("Provider accepted one test. No subscriber deliveries recorded.");
    return;
  }
  if (command === "preview") {
    const message = renderIssue(issue, origin, "preview");
    const file = "data/" + issue.slug;
    mkdirSync("data", { recursive: true });
    writeFileSync(file + ".html", message.html);
    writeFileSync(file + ".txt", message.text);
    const demo = renderIssue(previewIssue(issue, "all"), origin, "preview");
    writeFileSync(file + "-sponsors.html", demo.html);
    writeFileSync(file + "-sponsors.txt", demo.text);
    console.log(
      "Reader and sponsor previews written to " + file + "{,-sponsors}.{html,txt}. No email sent.",
    );
    return;
  }
  if (command !== "send" || !slug)
    throw new Error("Choose preview or send with an explicit issue slug.");
  if (issue.sample) throw new Error("Sample issues cannot be sent.");
  const launch = issue.slug === firstIssue.slug;
  if (
    launch &&
    (!publicOrigin(origin) ||
      process.env.FRIDAY_MERGE_001 !== "1" ||
      process.env.PRESS_ENABLE_SENDING !== "1")
  )
    throw Error("Publish issue 001 on HTTPS and enable sending before the launch send.");
  const send = mailer();
  const count = await deliver(issue, origin, send, {
    excludeInternal: launch,
    until: launch ? await launchCutoff() : undefined,
    tracking: process.env.PRESS_TRACK_CLICKS === "1",
  });
  console.log(count + " messages accepted by the provider.");
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
