import { stripeClient, paidCheckout, recordRefund } from "@/lib/press/billing";
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) return new Response(null, { status: 503 });
  const client = stripeClient();
  let event;
  try {
    event = client.webhooks.constructEvent(
      await req.text(),
      req.headers.get("stripe-signature") || "",
      secret,
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  let matched = true;
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const s = event.data.object;
    if (s.metadata?.inquiry && s.payment_status === "paid") {
      const invoice =
        typeof s.invoice === "string" ? await client.invoices.retrieve(s.invoice) : s.invoice;
      matched = await paidCheckout(
        {
          ...s,
          payment_intent:
            typeof s.payment_intent === "string" ? s.payment_intent : s.payment_intent?.id || null,
        },
        invoice?.hosted_invoice_url || null,
        new Date(event.created * 1000).toISOString(),
      );
    }
  }
  if (event.type === "charge.refunded") {
    const c = event.data.object;
    if (typeof c.payment_intent === "string") {
      const found = await recordRefund(c.payment_intent, c.amount_refunded);
      if (c.metadata?.inquiry) matched = found;
    }
  }
  return new Response(null, { status: matched ? 204 : 503 });
}
