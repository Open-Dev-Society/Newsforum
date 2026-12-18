import { requireMember } from "@/lib/member";
import { NextResponse } from "next/server";
import { community } from "@/db/community";
import { onNeon } from "@/db/pg/neon";
import { getPolls } from "@/db/queries";
import { internalError, readJsonBody } from "@/lib/api-utils";
import { getReaderIdFromCookies } from "@/lib/reader";
import { CATEGORIES } from "@/lib/constants";
import type { PollOption, StoryCategory } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const readerId = await getReaderIdFromCookies();
    return NextResponse.json({ polls: await getPolls(readerId) });
  } catch (err: unknown) {
    return internalError("GET /api/polls", err, "Failed to load polls.");
  }
}

export async function POST(request: Request) {
  try {
    const { member, error } = await requireMember(request);
    if (error) return error;
    const body = await readJsonBody<{
      action?: unknown;
      question?: unknown;
      options?: unknown;
      category?: unknown;
      pollId?: unknown;
      optionIndex?: unknown;
    }>(request);
    if (!body) {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    if (body.action === "create") {
      const question = String(body.question ?? "")
        .trim()
        .slice(0, 200);
      const rawOptions = Array.isArray(body.options) ? body.options : [];
      const cleanOptions = Array.from(
        new Set(rawOptions.map((o: unknown) => String(o).trim().slice(0, 80)).filter(Boolean)),
      ).slice(0, 4);
      const category: StoryCategory = CATEGORIES.includes(body.category as StoryCategory)
        ? (body.category as StoryCategory)
        : "Tech";

      if (question.length < 8 || cleanOptions.length < 2) {
        return NextResponse.json(
          { error: "Provide a poll question (8+ chars) and 2–4 unique options." },
          { status: 400 },
        );
      }

      const db = community();
      const created = await db
        .insertInto("polls")
        .values({
          memberId: member.id,
          question,
          category,
          optionsJson: JSON.stringify(cleanOptions.map((label: string) => ({ label, votes: 0 }))),
          totalVotes: 0,
          createdAt: new Date().toISOString(),
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      return NextResponse.json({ poll: { ...created, memberId: undefined } }, { status: 201 });
    }

    const pollId = Number(body.pollId);
    const optionIndex = Number(body.optionIndex);
    if (
      !Number.isInteger(pollId) ||
      pollId <= 0 ||
      !Number.isInteger(optionIndex) ||
      optionIndex < 0
    ) {
      return NextResponse.json({ error: "Invalid poll vote." }, { status: 400 });
    }

    const readerId = "member:" + member.id;
    const outcome = await community()
      .transaction()
      .execute(async (db) => {
        const poll = await db
          .selectFrom("polls")
          .selectAll()
          .where("id", "=", pollId)
          .$if(onNeon(), (q) => q.forUpdate())
          .executeTakeFirst();
        if (!poll) return { status: 404 as const, error: "Poll not found." };

        const options = JSON.parse(poll.optionsJson) as PollOption[];
        if (!Array.isArray(options) || optionIndex >= options.length) {
          return { status: 400 as const, error: "Invalid option." };
        }

        const existing = await db
          .selectFrom("pollVotes")
          .selectAll()
          .where("readerId", "=", readerId)
          .where("pollId", "=", pollId)
          .executeTakeFirst();
        if (existing) {
          if (existing.optionIndex === optionIndex) {
            return {
              status: 200 as const,
              poll: {
                id: poll.id,
                question: poll.question,
                category: poll.category,
                options,
                totalVotes: poll.totalVotes,
                myVoteIndex: optionIndex,
              },
            };
          }
          if (options[existing.optionIndex]) {
            options[existing.optionIndex].votes = Math.max(
              0,
              options[existing.optionIndex].votes - 1,
            );
          }
          options[optionIndex].votes += 1;
          await db
            .updateTable("pollVotes")
            .set({ optionIndex })
            .where("id", "=", existing.id)
            .execute();
        } else {
          options[optionIndex].votes += 1;
          await db
            .insertInto("pollVotes")
            .values({
              readerId,
              pollId,
              optionIndex,
              createdAt: new Date().toISOString(),
            })
            .execute();
        }

        const totalVotes = options.reduce((sum, o) => sum + o.votes, 0);
        await db
          .updateTable("polls")
          .set({ optionsJson: JSON.stringify(options), totalVotes })
          .where("id", "=", pollId)
          .execute();

        return {
          status: 200 as const,
          poll: {
            id: poll.id,
            question: poll.question,
            category: poll.category,
            options,
            totalVotes,
            myVoteIndex: optionIndex,
          },
        };
      });

    if (outcome.status !== 200) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    const response = NextResponse.json({ poll: outcome.poll });
    return response;
  } catch (err: unknown) {
    return internalError("POST /api/polls", err, "Poll action failed.");
  }
}
