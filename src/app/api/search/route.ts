import { NextResponse } from "next/server";
import { issueMatches } from "@/lib/editions";

import { getStories } from "@/db/queries";

import { published } from "@/lib/press/editorial";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const items = (await getStories({
    query: q || undefined,
    sort: "trending",
    limit: 8,
  })).map((s) => ({
    id: s.id,
    slug: s.slug,
    title: s.title,
    category: s.category,
    sourceName: s.sourceName,
    upvotes: s.upvotes,
    readMinutes: s.readMinutes,
  }));
  const { posts, editions } = await published();
  const articles = posts
    .filter((post) =>
      [post.title, post.category, post.summary, "Open Dev Society"]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
    )
    .slice(0, q ? 3 : 1)
    .map((post) => ({
      id: post.slug,
      slug: post.slug,
      category: "Blog",
      title: post.title,
      sourceName: "Open Dev Society",
      isPost: true,
    }));
  const issues = editions
    .filter((issue) => issueMatches(issue, q))
    .slice(0, q ? 3 : 1)
    .map((issue) => ({
      id: "issue-" + issue.slug,
      slug: issue.slug,
      category: "Newsletter",
      title: issue.title,
      sourceName: "Open Dev Society",
      isIssue: true,
    }));
  return NextResponse.json({ items: [...issues, ...articles, ...items].slice(0, 8) });
}
