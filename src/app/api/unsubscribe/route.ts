import { one, utc } from "@/lib/press/store";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return new Response(null, { status: 400 });
  const form = await request.formData().catch(() => null);
  if (form?.get("List-Unsubscribe") !== "One-Click") return new Response(null, { status: 400 });
  const reason = form.get("feedback");
  const result = await one(
    `UPDATE press.subscribers SET
   status=CASE WHEN status='active' THEN 'unsubscribed' ELSE status END,
   suppressed_at=COALESCE(suppressed_at,?),feedback=COALESCE(?,feedback)
   WHERE id=(SELECT subscriber_id FROM press.newsletter_deliveries WHERE token=?) RETURNING id`,
    [utc(), typeof reason === "string" ? reason.trim().slice(0, 300) || null : null, token],
  );
  if (!result) return new Response(null, { status: 404 });
  return NextResponse.json({ success: true });
}
