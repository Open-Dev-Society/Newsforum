import { firstIssue } from "./first-issue";
import { one, rows, setting, utc } from "@/lib/press/store";
import { issuePath } from "@/lib/editions";

export function publicOrigin(origin: string) {
  try {
    const url = new URL(origin);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname === "/" &&
      !/^(localhost|127\.|\[::1\])/.test(url.hostname)
    );
  } catch {
    return false;
  }
}

export async function launchCheck(origin: string) {
  const env = process.env;
  const audience = await one<{ n: number | string }>(
    "SELECT COUNT(*) AS n FROM press.subscribers WHERE status='active' AND internal=0",
  );
  const sent = await one<{ n: number | string }>(
    "SELECT COUNT(*) AS n FROM press.newsletter_deliveries WHERE issue=?",
    [firstIssue.slug],
  );
  const checks = {
    "Reader edition supplied": !firstIssue.sample,
    "Public HTTPS site origin": publicOrigin(origin),
    "Durable publication store": Boolean(
      env.NEON_DATABASE_URL?.trim() ||
        (env.PUBLICATION_STORE === "postgres" && env.DATABASE_URL?.trim()) ||
        (!env.VERCEL && env.DATABASE_PATH && env.DATABASE_PATH !== ":memory:"),
    ),
    "Issue enabled on hosted site": env.FRIDAY_MERGE_001 === "1",
    "Sender and mail provider configured": Boolean(
      env.NEWSLETTER_FROM &&
        (env.RESEND_API_KEY || /^smtps?:\/\//.test(env.NEWSLETTER_SMTP_URL || "")),
    ),
    "Test inbox configured": Boolean(env.PRESS_TEST_TO),
    "Active external subscribers": Number(audience?.n) > 0,
  };
  console.log("The Friday Merge 001 · readiness");
  for (const [label, ok] of Object.entries(checks)) console.log(ok ? "OK  " : "TODO", label);
  console.log(
    "Active external addresses",
    Number(audience?.n),
    "Existing delivery records",
    Number(sent?.n),
  );
  console.log("Web edition", new URL(issuePath(firstIssue), origin).href);
  console.log("No email sent. Check consent, the live page and a delivered test before sending.");
  return Object.values(checks).every(Boolean);
}

// A later retry must never expand the launch audience to people who joined afterward.
export async function launchCutoff() {
  const name = "audience:" + firstIssue.slug;
  await rows(
    "INSERT INTO press.desk_settings(name,value) VALUES(?,?) ON CONFLICT(name) DO NOTHING",
    [name, utc()],
  );
  const cutoff = await setting(name);
  if (!cutoff) throw Error("Could not establish the issue cutoff.");
  return cutoff;
}
