import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { getStories } from "@/db/queries";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { getReaderIdFromCookies } from "@/lib/reader";
import { CATEGORIES, CATEGORY_STYLE } from "@/lib/constants";
import { extractDomain, isSafeHttpUrl, slugify } from "@/lib/utils";
import type { StoryCategory } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") ?? undefined;
    const source = searchParams.get("source") ?? undefined;
    const sortParam = searchParams.get("sort");
    const sort =
      sortParam === "latest" || sortParam === "discussed" || sortParam === "signal"
        ? sortParam
        : "trending";
    const query = searchParams.get("q") ?? undefined;
    const rawLimit = Number(searchParams.get("limit"));
    const limit =
      Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 120) : 80;
    const readerId = getReaderIdFromCookies();

    const items = getStories({ category, source, sort, query, limit, readerId });
    return NextResponse.json({ items, stories: items });
  } catch (err: unknown) {
    return internalError("GET /api/stories", err, "Failed to load threads.");
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody<{
      title?: unknown;
      summary?: unknown;
      sourceUrl?: unknown;
      author?: unknown;
      category?: unknown;
      whyItMatters?: unknown;
      bullCase?: unknown;
      bearCase?: unknown;
      crispyTake?: unknown;
      sourceName?: unknown;
    }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const title = String(body.title ?? "").trim().slice(0, 180);
    const summary = String(body.summary ?? "").trim().slice(0, 1000);
    const sourceUrl = String(body.sourceUrl ?? "https://kyber.forum").trim().slice(0, 500);
    const author =
      (String(body.author ?? "Community Member").trim() || "Community Member").slice(0, 50);
    const category: StoryCategory = CATEGORIES.includes(body.category as StoryCategory)
      ? (body.category as StoryCategory)
      : "Tech";
    const whyItMatters = (
      String(body.whyItMatters ?? "").trim() ||
      "Flagged directly by a Kyber practitioner for signal validation."
    ).slice(0, 300);
    const bullCase = (
      String(body.bullCase ?? "").trim() ||
      "Immediate production value if verified cleanly by early adopters."
    ).slice(0, 300);
    const bearCase = (
      String(body.bearCase ?? "").trim() ||
      "Needs independent benchmarks and sustained operational reliability."
    ).slice(0, 300);

    if (title.length < 8) {
      return NextResponse.json(
        { error: "Headline must be at least 8 characters." },
        { status: 400 }
      );
    }
    if (summary.length < 12) {
      return NextResponse.json(
        { error: "Add a crisp summary (12+ characters)." },
        { status: 400 }
      );
    }
    if (!isSafeHttpUrl(sourceUrl)) {
      return NextResponse.json(
        { error: "Please provide a valid http:// or https:// link." },
        { status: 400 }
      );
    }

    const bullets = Array.isArray(body.crispyTake)
      ? body.crispyTake
          .map((x: unknown) => String(x).trim().slice(0, 220))
          .filter(Boolean)
          .slice(0, 3)
      : [summary, whyItMatters];

    const { db } = getDb();
    const baseSlug = slugify(title).slice(0, 60) || `post-${Date.now()}`;
    const existingSlug = db
      .select({ id: schema.stories.id })
      .from(schema.stories)
      .where(eq(schema.stories.slug, baseSlug))
      .get();
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;
    const now = new Date().toISOString();

    const created = db
      .insert(schema.stories)
      .values({
        slug,
        title,
        summary,
        crispyTakeJson: JSON.stringify(bullets),
        whyItMatters,
        bullCase,
        bearCase,
        signalScore: 80,
        body: `${summary}\n\n${whyItMatters}`,
        category,
        sourceName: body.sourceName
          ? String(body.sourceName).trim().slice(0, 40)
          : "Kyber",
        sourceUrl,
        domain: extractDomain(sourceUrl),
        author,
        readMinutes: 2,
        coverVariant: CATEGORY_STYLE[category].cover,
        isFeatured: false,
        isBreaking: true,
        upvotes: 1,
        fireCount: 1,
        mindblownCount: 0,
        bullishCount: 1,
        skepticCount: 0,
        commentCount: 0,
        repoStatsJson: "{}",
        publishedAt: now,
        createdAt: now,
      })
      .returning()
      .get();

    return NextResponse.json({ story: created }, { status: 201 });
  } catch (err: unknown) {
    return internalError("POST /api/stories", err, "Failed to publish thread.");
  }
}
