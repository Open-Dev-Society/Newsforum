import { listStories } from "@/db/repositories/stories";
import { SITE_CONFIG } from "@/lib/constants";

export const dynamic = "force-dynamic";

function esc(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const items = await listStories({ sort: "latest", limit: 25 });
  const baseUrl = SITE_CONFIG.url.replace(/\/$/, "");

  const xmlItems = items
    .map((s) => {
      const link = `${baseUrl}/story/${s.slug}`;
      return `
    <item>
      <title>${esc(s.title)}</title>
      <link>${esc(link)}</link>
      <guid isPermaLink="true">${esc(link)}</guid>
      <pubDate>${new Date(s.publishedAt).toUTCString()}</pubDate>
      <category>${esc(s.category)}</category>
      <description>${esc(s.summary)}</description>
    </item>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(SITE_CONFIG.name)}</title>
    <link>${esc(baseUrl)}</link>
    <description>${esc(SITE_CONFIG.description)}</description>${xmlItems}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=180",
    },
  });
}
