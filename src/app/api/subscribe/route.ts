import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { CATEGORIES } from "@/lib/constants";
import type { StoryCategory } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody<{ email?: unknown; topics?: unknown }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    const topics: StoryCategory[] = Array.isArray(body.topics)
      ? Array.from(
          new Set(
            body.topics.filter((t: unknown): t is StoryCategory =>
              CATEGORIES.includes(t as StoryCategory)
            )
          )
        )
      : ["AI", "Tech", "Markets"];

    const { db } = getDb();
    const existing = db
      .select({ id: schema.subscribers.id })
      .from(schema.subscribers)
      .where(eq(schema.subscribers.email, email))
      .get();

    if (existing) {
      db.update(schema.subscribers)
        .set({ topicsJson: JSON.stringify(topics), status: "active" })
        .where(eq(schema.subscribers.id, existing.id))
        .run();
    } else {
      db.insert(schema.subscribers)
        .values({
          email,
          topicsJson: JSON.stringify(topics),
          status: "active",
          createdAt: new Date().toISOString(),
        })
        .run();
    }

    return NextResponse.json({
      success: true,
      message: "You're in! Daily Kyber dispatch drops are active.",
      email,
    });
  } catch (err: unknown) {
    return internalError("POST /api/subscribe", err, "Subscription failed.");
  }
}
