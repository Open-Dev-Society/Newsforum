import { NextRequest, NextResponse } from "next/server";
import { published } from "@/lib/press/editorial";
import { rows, secret, utc } from "@/lib/press/store";
import { issuePath } from "@/lib/editions";

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== request.nextUrl.origin)
    return new Response("Invalid origin", { status: 403 });
  const form = await request.formData().catch(() => null);
  const vote = form?.get("vote");
  if (vote !== "yes" && vote !== "no") return new Response("Invalid answer", { status: 400 });
  const issue = (await published()).editions.find((item) => item.slug === form?.get("issue"));
  if (!issue) return new Response("Issue not found", { status: 404 });
  const cookie = request.cookies.get("merge-feedback")?.value ?? "";
  const reader = /^[a-f0-9]{64}$/.test(cookie) ? cookie : secret();
  await rows(
    `INSERT INTO press.desk_feedback(issue,reader,vote,updated) VALUES(?,?,?,?)
    ON CONFLICT(issue,reader) DO UPDATE SET vote=excluded.vote,updated=excluded.updated`,
    [issue.slug, reader, vote, utc()],
  );
  const response = NextResponse.redirect(
    new URL(issuePath(issue) + "?feedback=saved#feedback", request.url),
    303,
  );
  response.cookies.set("merge-feedback", reader, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    maxAge: 86400 * 90,
    path: "/api/newsletter/feedback",
  });
  return response;
}
