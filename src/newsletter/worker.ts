import { asIssue, weeklyDraft, type Draft } from "@/lib/press/editorial";
import { check, one, rows, utc } from "@/lib/press/store";
import { deliver, hasRecipients, type Send } from "./deliver";
import { mailer } from "./provider";
import { type Edition } from "@/lib/editions";
const welcome: Edition = {
  number: 0,
  slug: "_welcome",
  title: "Welcome to The Friday Merge",
  intro:
    "Every Friday, we explain the week’s biggest tech stories, dig into the engineering behind one of them and give you a practical example to try.",
  sections: [
    {
      id: "welcome",
      title: "Start reading",
      label: "Dear Localhost",
      paragraphs: [
        "Browse our archive or use the preferences link below to choose topics and invite a friend.",
      ],
      link: "Read the archive",
      href: "/newsletter",
    },
  ],
};
export async function tick(origin: string, send?: Send, now = utc()) {
  check(new URL(origin).protocol === "https:", "Use a public HTTPS origin for the worker.");
  if (process.env.PRESS_AUTO_DRAFT === "1" && new Date(now).getUTCDay() === 3)
    await weeklyDraft("worker");
  const due = await rows<Draft>(
    `SELECT * FROM press.desk_editions WHERE (state='scheduled' AND scheduled<=?) OR (state='sending' AND updated<?) ORDER BY scheduled LIMIT 4`,
    [now, new Date(Date.parse(now) - 15 * 60000).toISOString()],
  );
  let sent = 0,
    finished = 0;
  for (const draft of due) {
    // Resolve the sender before making an approved edition public.
    if (draft.kind === "issue") send ??= mailer();
    const claimed = await one(
      `UPDATE press.desk_editions SET state='sending',published=COALESCE(published,?),updated=?,revision=revision+1 WHERE id=? AND state=? AND revision=? RETURNING id`,
      [now, now, draft.id, draft.state, draft.revision],
    );
    if (!claimed) continue;
    try {
      const count =
        draft.kind === "post"
          ? 0
          : await deliver(asIssue(draft), origin, send!, {
              batch: 40,
              segment: draft.segment,
              subjectB: draft.subject_b,
              until: draft.scheduled!,
              tracking: process.env.PRESS_TRACK_CLICKS === "1",
            });
      sent += count;
      const remaining =
        draft.kind === "issue" &&
        (await hasRecipients(draft.slug, draft.scheduled!, draft.segment));
      await rows("UPDATE press.desk_editions SET state=?,updated=? WHERE id=? AND revision=?", [
        remaining ? "scheduled" : "published",
        now,
        draft.id,
        draft.revision + 1,
      ]);
      if (!remaining) finished++;
    } catch (error) {
      await rows("UPDATE press.desk_editions SET state='review' WHERE id=? AND revision=?", [
        draft.id,
        draft.revision + 1,
      ]);
      throw error;
    }
  }
  if (process.env.PRESS_WELCOME === "1")
    sent += await deliver(welcome, origin, send ?? mailer(), { batch: 20, welcome: true });
  return { sent, finished };
}
