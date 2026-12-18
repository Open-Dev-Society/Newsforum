import Stripe from "stripe";
import { one, rows, utc, check } from "./store";
import { orderById, type Lead } from "./campaigns";

export function stripeClient() {
  check(process.env.STRIPE_SECRET_KEY, "Configure Stripe before creating checkout links.");
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}
export async function createCheckout(lead: Lead) {
  check(
    process.env.STRIPE_WEBHOOK_SECRET,
    "Configure Stripe webhook verification before taking payments.",
  );
  const stripe = stripeClient();
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  check(origin && new URL(origin).protocol === "https:", "Configure the public HTTPS site URL.");
  check(
    lead.amount &&
      lead.amount > 0 &&
      (await one("SELECT day FROM press.desk_slots WHERE inquiry=?", [lead.id])),
    "Reserve dates before creating a payment link.",
  );
  const id = lead.id;
  await rows(
    "INSERT INTO press.desk_orders(inquiry,amount,updated) VALUES(?,?,?) ON CONFLICT DO NOTHING",
    [id, lead.amount, utc()],
  );
  const order = await orderById(id);
  check(
    order && !order.paid && order.amount === lead.amount,
    "This order is already paid or changed.",
  );
  if (order.session_id) {
    const old = await stripe.checkout.sessions.retrieve(order.session_id);
    check(old.status === "expired", "Use the existing payment link or wait for it to expire.");
  }
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      invoice_creation: { enabled: true },
      customer_email: lead.email,
      payment_intent_data: { metadata: { inquiry: String(id) } },
      metadata: { inquiry: String(id) },
      success_url: new URL("/sponsor?checkout=complete", origin).href,
      cancel_url: new URL("/sponsor", origin).href,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: order.amount,
            product_data: {
              name:
                "The Friday Merge · " +
                lead.placement +
                " · " +
                (lead.run === "four" ? "Four Fridays" : "One Friday"),
            },
          },
        },
      ],
    },
    { idempotencyKey: "press-" + id + "-" + (order.session_id || "first") },
  );
  await rows(
    "UPDATE press.desk_orders SET session_id=?, checkout_url=?, updated=? WHERE inquiry=? AND paid IS NULL",
    [session.id, session.url, utc(), id],
  );
}
export async function paidCheckout(
  session: {
    livemode: boolean;
    id: string;
    amount_total: number | null;
    currency: string | null;
    payment_status: string;
    payment_intent: string | null;
  },
  invoice: string | null,
  paid: string,
) {
  if (
    session.payment_status !== "paid" ||
    session.currency !== "usd" ||
    !session.payment_intent ||
    !session.amount_total
  )
    return false;
  return !!(await one(
    `UPDATE press.desk_orders SET live=?,paid=COALESCE(paid,?),intent=?,invoice_url=COALESCE(?,invoice_url),updated=? WHERE session_id=? AND amount=? RETURNING inquiry`,
    [
      Number(session.livemode),
      paid,
      session.payment_intent,
      invoice,
      utc(),
      session.id,
      session.amount_total,
    ],
  ));
}
export async function recordRefund(intent: string, cents: number) {
  check(Number.isSafeInteger(cents) && cents >= 0, "Invalid refund");
  return !!(await one(
    "UPDATE press.desk_orders SET refunded=CASE WHEN refunded<? THEN ? ELSE refunded END,updated=? WHERE intent=? AND amount>=? RETURNING inquiry",
    [cents, cents, utc(), intent, cents],
  ));
}
