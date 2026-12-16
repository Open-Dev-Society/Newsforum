import { NextResponse } from "next/server";
import { createUserStory, listStories } from "@/db/repositories/stories";
import { requireWriteActorContext, resolveReadActorId } from "@/lib/auth-actor";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { CATEGORIES, SCIENCE_DISCIPLINES } from "@/lib/constants";
import { attachReaderCookie } from "@/lib/reader";
import { isSafeHttpUrl } from "@/lib/utils";
import type { ScienceDiscipline, StoryCategory } from "@/types";

export const dynamic = "force-dynamic";

const VALID_DISCIPLINE_SET = new Set<string>(SCIENCE_DISCIPLINES.map((d) => d.key));

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") ?? undefined;
    const rawDiscipline = searchParams.get("discipline")?.toLowerCase();
    const discipline =
      rawDiscipline && VALID_DISCIPLINE_SET.has(rawDiscipline)
        ? (rawDiscipline as ScienceDiscipline)
        : undefined;
    const source = searchParams.get("source") ?? undefined;
    const sortParam = searchParams.get("sort");
    const sort =
      sortParam === "latest" ||
      sortParam === "discussed" ||
      sortParam === "signal" ||
      sortParam === "top"
        ? sortParam
        : "trending";
    const query = searchParams.get("q") ?? undefined;
    const rawLimit = Number(searchParams.get("limit"));
    const limit =
      Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 400) : 350;
    const readerId = await resolveReadActorId();

    const items = await listStories({
      category,
      discipline,
      source,
      sort,
      query,
      limit,
      readerId,
    });
    return NextResponse.json({ items, stories: items });
  } catch (err: unknown) {
    return internalError("GET /api/stories", err, "Failed to load threads.");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireWriteActorContext();
    if (actor.errorResponse) return actor.errorResponse;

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
    const sourceUrl = String(body.sourceUrl ?? "https://dearlocalhost.opendevsociety.org").trim().slice(0, 500);
    const fallbackAuthor =
      actor.profile?.displayName || actor.profile?.username || "Community Member";
    const author = (String(body.author ?? "").trim() || fallbackAuthor).slice(0, 50);
    const category: StoryCategory = CATEGORIES.includes(body.category as StoryCategory)
      ? (body.category as StoryCategory)
      : "Tech";
    const whyItMatters = (
      String(body.whyItMatters ?? "").trim() ||
      "Shared by a member of the Dear Localhost community."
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

    const created = await createUserStory({
      authorId: actor.user?.id ?? null,
      title,
      summary,
      sourceUrl,
      author,
      category,
      whyItMatters,
      bullCase,
      bearCase,
      crispyTake: bullets,
      sourceName: body.sourceName
        ? String(body.sourceName).trim().slice(0, 40)
        : "Dear Localhost",
    });

    const response = NextResponse.json({ story: created }, { status: 201 });
    return attachReaderCookie(response, actor.actorId, actor.isReaderCookieNew);
  } catch (err: unknown) {
    return internalError("POST /api/stories", err, "Failed to publish thread.");
  }
}
