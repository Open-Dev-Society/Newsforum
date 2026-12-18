import { timingSafeEqual } from "node:crypto";
import { weeklyDraft } from "@/lib/press/editorial";
import { tick } from "@/newsletter/worker";
export const maxDuration = 300;
export async function POST(request: Request) {
  const key = process.env.PRESS_WORKER_SECRET;
  const given = Buffer.from(request.headers.get("authorization") || "");
  const expected = Buffer.from("Bearer " + key);
  if (
    !key ||
    key.length < 32 ||
    given.length !== expected.length ||
    !timingSafeEqual(given, expected)
  )
    return new Response(null, { status: 403 });
  if (new URL(request.url).searchParams.get("mode") === "draft") {
    if (process.env.PRESS_AUTO_DRAFT !== "1")
      return Response.json({ error: "Automatic drafts disabled" }, { status: 503 });
    return Response.json({ created: Boolean(await weeklyDraft("worker")) });
  }
  if (process.env.PRESS_ENABLE_SENDING !== "1")
    return Response.json({ error: "Worker disabled" }, { status: 503 });
  return Response.json(await tick(process.env.NEXT_PUBLIC_SITE_URL || ""));
}
