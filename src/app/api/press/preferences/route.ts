import { one } from "@/lib/press/store";
import { CATEGORIES, SITE_CONFIG } from "@/lib/constants";
import { sameOrigin } from "@/lib/member";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  const f = await req.formData(),
    token = String(f.get("token") || "");
  const topics = CATEGORIES.filter((c) => f.getAll("topic").includes(c));
  if (
    !/^[a-f0-9]{64}$/.test(token) ||
    !(await one(
      "UPDATE press.subscribers SET topics_json=?,verified_at=COALESCE(verified_at,?) WHERE preferences_token=? AND status='active' RETURNING id",
      [JSON.stringify(topics), new Date().toISOString(), token],
    ))
  )
    return new Response(null, { status: 400 });
  return Response.redirect(new URL("/preferences?saved=1&token=" + token, SITE_CONFIG.url), 303);
}
