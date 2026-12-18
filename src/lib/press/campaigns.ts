import { check, InputError, one, rows, utc } from "./store";
import { packages, rate, type Run } from "@/lib/sponsorship";
import type { Placement } from "@/lib/editions";

export type Lead = {
  id: number;
  company: string;
  email: string;
  brief: string;
  placement: string | null;
  run: Run | null;
  amount: number | null;
  creative: string | null;
  stage: string;
  notes: string;
  next_contact: string | null;
  approved: number;
  created_at: string;
};
export type Order = {
  live: number;
  amount: number;
  paid: string | null;
  checkout_url: string | null;
  invoice_url: string | null;
  refunded: number;
  session_id: string | null;
};
export const stages = ["new", "contacted", "negotiating", "booked", "renewal", "closed"];
export const leadById = (id: number) =>
  one<Lead>("SELECT * FROM press.sponsor_inquiries WHERE id=?", [id]);
export const orderById = (id: number) =>
  one<Order>("SELECT * FROM press.desk_orders WHERE inquiry=?", [id]);
export const money = (cents: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
export function offer(placement: string, run: string) {
  const plan = packages.find((p) => p.id === placement);
  check(plan && (run === "single" || run === "four"), "Choose a placement and campaign length.");
  return { plan, amount: rate(plan, run) * 100 };
}
export async function reserve(lead: Lead, start: string) {
  const date = new Date(start + "T00:00:00Z");
  check(
    /^\d{4}-\d{2}-\d{2}$/.test(start) &&
      date.getUTCDay() === 5 &&
      date.toISOString().startsWith(start) &&
      start >= utc().slice(0, 10),
    "Choose an upcoming Friday.",
  );
  const { plan } = offer(lead.placement || "", lead.run || "");
  const days = Array.from({ length: lead.run === "four" ? 4 : 1 }, (_, i) =>
    new Date(+date + i * 7 * 86400000).toISOString().slice(0, 10),
  );
  const positions = plan.id === "exclusive" ? ["title", "featured"] : [plan.id];
  const slots = days.flatMap((day) => positions.map((position) => [day, position, lead.id]));
  check(
    !(await one("SELECT 1 AS n FROM press.desk_slots WHERE inquiry=?", [lead.id])),
    "This campaign is already booked.",
  );
  check(
    !(await one(
      `SELECT id FROM press.desk_editions WHERE kind='issue' AND state!='draft' AND substr(scheduled,1,10) IN (${days.map(() => "?").join(",")})`,
      days,
    )),
    "An edition is locked on one of these dates. Return it to draft before booking.",
  );
  try {
    // A single multi-row insert makes the entire four-Friday takeover atomic.
    await rows(
      "INSERT INTO press.desk_slots(day,position,inquiry) VALUES " +
        slots.map(() => "(?,?,?)").join(","),
      slots.flat(),
    );
  } catch (e) {
    if (/unique|duplicate/i.test(String(e)))
      throw new InputError("One of those placements is already taken. Choose another date.");
    throw e;
  }
  await rows("UPDATE press.sponsor_inquiries SET stage='booked',next_contact=? WHERE id=?", [
    days.at(-1)!,
    lead.id,
  ]);
}
export async function release(id: number) {
  check(!(await orderById(id)), "A checkout exists. Reconcile payment before releasing inventory.");
  check(
    !(await one(
      `SELECT d.id FROM press.desk_slots s JOIN press.desk_editions d ON substr(d.scheduled,1,10)=s.day WHERE s.inquiry=? AND d.kind='issue' AND d.state!='draft'`,
      [id],
    )),
    "An edition is already locked for this campaign.",
  );
  await rows("DELETE FROM press.desk_slots WHERE inquiry=?", [id]);
  await rows(
    "UPDATE press.sponsor_inquiries SET stage='negotiating',next_contact=NULL WHERE id=?",
    [id],
  );
}
export async function approveCreative(lead: Lead, ad: Placement & { second: string }) {
  check(
    ad.company &&
      ad.company.length <= 120 &&
      ad.copy &&
      ad.copy.length <= 280 &&
      ad.label &&
      ad.label.length <= 45 &&
      ad.url.length <= 500 &&
      URL.canParse(ad.url) &&
      /^https:\/\//i.test(ad.url),
    "Provide company, message, link text and an HTTPS destination.",
  );
  check(
    lead.placement !== "exclusive" || (ad.second && ad.second.length <= 280),
    "Exclusive campaigns need a second message.",
  );
  if (lead.placement !== "exclusive") ad.second = "";
  await rows("UPDATE press.sponsor_inquiries SET approved=1,creative=? WHERE id=?", [
    JSON.stringify(ad),
    lead.id,
  ]);
}
