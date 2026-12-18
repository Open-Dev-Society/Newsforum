import { channels } from "@/lib/acquisition";
import { NextResponse } from "next/server";
import { rows, utc, isInternal, secret } from "@/lib/press/store";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { CATEGORIES } from "@/lib/constants";
import type { StoryCategory } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody<{
      email?: unknown;
      source?: unknown;
      topics?: unknown;
      ref?: unknown;
    }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();
    if (
      !email ||
      /[<>,;:"()\\]/.test(email) ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const topics: StoryCategory[] = Array.isArray(body.topics)
      ? Array.from(
          new Set(
            body.topics.filter((t: unknown): t is StoryCategory =>
              CATEGORIES.includes(t as StoryCategory),
            ),
          ),
        )
      : ["AI", "Tech", "Markets"];

    const source =
      typeof body.source === "string" &&
      [...channels, "newsletter", "feed", "forum", "story", "agents", "account"].includes(
        body.source,
      )
        ? body.source
        : "website";
    // A duplicate public signup must never undo an unsubscribe or change first-touch attribution.
    const ref = typeof body.ref === "string" && /^[a-f0-9]{24}$/.test(body.ref) ? body.ref : null;
    const now = utc();
    await rows(
      `INSERT INTO press.subscribers(email,source,topics_json,status,created_at,referral,preferences_token,referred_by,welcome_due,internal)
     VALUES(?,?,?,'active',?,?,?,(SELECT referral FROM press.subscribers WHERE referral=? AND status='active'),?,?)
     ON CONFLICT(email) DO NOTHING`,
      [
        email,
        source,
        JSON.stringify(topics),
        now,
        secret().slice(0, 24),
        secret(),
        ref,
        process.env.PRESS_WELCOME === "1" ? now : null,
        Number(isInternal(email)),
      ],
    );
    return NextResponse.json({
      success: true,
      message: "Thanks for signing up. Existing email preferences are unchanged.",
      email,
    });
  } catch (err: unknown) {
    return internalError("POST /api/subscribe", err, "Subscription failed.");
  }
}
