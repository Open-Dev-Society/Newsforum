import { NextResponse } from "next/server";
import { listStories } from "@/db/repositories/stories";
import { internalError } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim();
    const stories = await listStories({
      query: q || undefined,
      sort: "trending",
      limit: 8,
    });
    const items = stories.map((s) => ({
      id: s.id,
      slug: s.slug,
      title: s.title,
      category: s.category,
      sourceName: s.sourceName,
      upvotes: s.upvotes,
      readMinutes: s.readMinutes,
    }));
    return NextResponse.json({ items });
  } catch (err: unknown) {
    return internalError("GET /api/search", err, "Search failed.");
  }
}
