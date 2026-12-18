import { NextResponse } from "next/server";
import { authorizeAgent } from "@/lib/agent-keys";
import { getForumThreads, getStories } from "@/db/queries";
import { issuePath } from "@/lib/editions";
import { SITE_CONFIG } from "@/lib/constants";
import { resources } from "@/lib/agent-api";

import { published } from "@/lib/press/editorial";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function GET(
  request: Request,
  { params }: { params: Promise<{ resource: string }> },
) {
  const { resource } = await params;
  const status = await authorizeAgent(request);
  if (status === 401)
    return NextResponse.json(
      { error: "Provide an active bearer key from /agents." },
      { status, headers: { ...headers, "WWW-Authenticate": "Bearer" } },
    );
  if (status === 429)
    return NextResponse.json(
      { error: "Request limit reached." },
      {
        status,
        headers: { ...headers, "Retry-After": String(60 - (Math.floor(Date.now() / 1000) % 60)) },
      },
    );
  if (!Object.hasOwn(resources, resource))
    return NextResponse.json({ error: "Unknown resource." }, { status: 404, headers });
  const value = new URL(request.url).searchParams.get("limit") ?? "10";
  if (!/^([1-9]|1[0-9]|20)$/.test(value))
    return NextResponse.json(
      { error: "Use an integer limit from 1 to 20." },
      { status: 400, headers },
    );
  const limit = Number(value);
  const absolute = (path: string) => new URL(path, SITE_CONFIG.url).href;
  let items;
  if (resource === "feed") {
    items = (await getStories({ sort: "latest", limit })).map((s) => ({
      title: s.title,
      summary: s.summary,
      category: s.category,
      publishedAt: s.publishedAt,
      source: s.sourceName,
      url: absolute("/story/" + s.slug),
      sourceUrl: absolute(s.sourceUrl),
    }));
  } else if (resource === "issues") {
    const { editions } = await published();
    items = editions.slice(0, limit).map((e) => ({
      title: e.title,
      summary: e.intro,
      number: e.number,
      sample: !!e.sample,
      url: absolute(issuePath(e)),
      sections: e.sections.map((s) => ({
        title: s.title,
        url: absolute(issuePath(e) + "#" + s.id),
      })),
    }));
  } else {
    items = (await getForumThreads(false, limit)).map((t) => ({
      title: t.title,
      summary: t.summary,
      category: t.category,
      replies: t.count,
      updatedAt: t.activity,
      url: absolute("/story/" + t.slug + "#forum"),
    }));
  }
  return NextResponse.json({ items }, { headers });
}
