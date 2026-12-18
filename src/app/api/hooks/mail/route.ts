import { Webhook } from "svix";
import { mailEvent } from "@/newsletter/provider";
export async function POST(request: Request) {
  const key = process.env.RESEND_WEBHOOK_SECRET;
  if (!key) return new Response(null, { status: 503 });
  let event;
  try {
    event = new Webhook(key).verify(
      await request.text(),
      Object.fromEntries(request.headers),
    ) as unknown as { type: string; data: { email_id: string } };
  } catch {
    return new Response(null, { status: 400 });
  }
  if (
    !["email.bounced", "email.complained", "email.delivered", "email.opened"].includes(event.type)
  )
    return new Response(null, { status: 204 });
  if (!event.data?.email_id) return new Response(null, { status: 400 });
  const matched = await mailEvent(event.type, event.data.email_id);
  // A webhook can race the send response. Let the provider retry that event.
  return new Response(null, { status: matched ? 204 : 503 });
}
