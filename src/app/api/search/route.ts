import { NextResponse } from "next/server";
import { getStories } from "@/db/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const items = getStories({
    query: q || undefined,
    sort: q ? "trending" : "trending",
    limit: 8,
  }).map((s) => ({
    id: s.id,
    slug: s.slug,
    title: s.title,
    category: s.category,
    sourceName: s.sourceName,
    upvotes: s.upvotes,
    readMinutes: s.readMinutes,
  }));
  return NextResponse.json({ items });
}
