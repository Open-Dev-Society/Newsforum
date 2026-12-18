import { one, rows, utc } from "@/lib/press/store";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const token = search.get("t") || "",
    item = search.get("k") || "";
  const miss = () => new Response(null, { status: 404 });
  if (!/^[a-f0-9]{64}$/.test(token) || !/^(title|featured|section\d+)$/.test(item)) return miss();
  const d = await one<{ destinations: string; issue: string; subscriber_id: number }>(
    "SELECT destinations,issue,subscriber_id FROM press.newsletter_deliveries WHERE tracking=?",
    [token],
  );
  if (!d) return miss();
  const url = JSON.parse(d.destinations)[item];
  if (!url || !/^https?:\/\//.test(url)) return miss();
  if (
    request.method === "GET" &&
    !/bot|spider|scanner|preview|prefetch/i.test(request.headers.get("user-agent") || "")
  ) {
    await rows(
      "INSERT INTO press.desk_clicks(issue,subscriber_id,item,clicked) VALUES(?,?,?,?) ON CONFLICT DO NOTHING",
      [d.issue, d.subscriber_id, item, utc()],
    );
    await rows(
      "UPDATE press.newsletter_deliveries SET clicked_at=COALESCE(clicked_at,?) WHERE tracking=?",
      [utc(), token],
    );
  }
  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
