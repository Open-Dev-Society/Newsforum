import { currentAdmin } from "@/lib/press/admin";
import { check, one, rows, utc, InputError } from "@/lib/press/store";
import {
  asIssue,
  article,
  draftById,
  saveDraft,
  schedule,
  weeklyDraft,
} from "@/lib/press/editorial";
import { approveCreative, leadById, offer, reserve, release, stages } from "@/lib/press/campaigns";
import { createCheckout } from "@/lib/press/billing";
import { suggest } from "@/lib/press/assistant";
import { mailer } from "@/newsletter/provider";
import { renderIssue } from "@/newsletter/message";
import { SITE_CONFIG } from "@/lib/constants";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (
    !origin ||
    ![new URL(request.url).origin, SITE_CONFIG.url.replace(/\/$/, "")].includes(origin)
  )
    return new Response(null, { status: 403 });
  const member = await currentAdmin();
  if (!member) return new Response(null, { status: 403 });
  const f = await request.formData();
  const val = (key: string) => String(f.get(key) || "").trim();
  const action = val("action"),
    id = Number(val("id"));
  const back = val("back");
  const redirect = (path: string) => Response.redirect(new URL(path, origin), 303);
  const fallback = /^\/admin(?:\/[a-z]+)*(?:\/\d+)?$/.test(back) ? back : "/admin";
  try {
    if (action === "draft") {
      const saved = await saveDraft(
        {
          id,
          revision: Number(val("revision")),
          title: val("title"),
          intro: val("intro"),
          body: val("body"),
          subjectB: val("subjectB"),
          kind: val("kind"),
          segment: val("segment"),
        },
        member.id,
      );
      check(saved, "Could not save this draft.");
      return redirect("/admin/editor/" + saved + "?saved=1");
    }
    if (action === "weekly") {
      const saved = await weeklyDraft(member.id);
      check(saved, "This week’s roundup is already in the editorial queue.");
      return redirect("/admin/editor/" + saved);
    }
    if (["schedule", "cancel", "test", "assist", "resume", "publish"].includes(action)) {
      const d = await draftById(id);
      check(d && d.revision === Number(val("revision")), "Reload to review the latest revision.");
      if (action === "cancel") {
        const doc = article(d);
        check(
          await one(
            "UPDATE press.desk_editions SET state='draft',scheduled=NULL,document=?,revision=revision+1 WHERE id=? AND revision=? AND state='scheduled' AND published IS NULL RETURNING id",
            [JSON.stringify({ intro: doc.intro, body: doc.body }), d.id, d.revision],
          ),
          "Only unsent schedules can be cancelled.",
        );
      } else if (action === "resume") {
        check(
          await one(
            "UPDATE press.desk_editions SET state='scheduled',revision=revision+1 WHERE id=? AND state='review' RETURNING id",
            [id],
          ),
          "No paused send found.",
        );
      } else if (action === "publish") {
        check(
          d.kind === "post" &&
            d.state === "draft" &&
            asIssue(d).sections.length &&
            asIssue(d).sections.every((s) => s.paragraphs.length),
          "Only completed engineering posts can publish directly.",
        );
        check(
          await one(
            "UPDATE press.desk_editions SET state='published',published=?,updated=?,revision=revision+1 WHERE id=? AND state='draft' AND revision=? RETURNING id",
            [utc(), utc(), id, d.revision],
          ),
          "Reload this draft.",
        );
      } else if (action === "schedule") {
        check(
          val("confirm") === "yes" && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(val("when")),
          "Review the send and confirm a UTC date.",
        );
        await schedule(d, val("when") + ":00Z");
      } else if (action === "test") {
        check(d.kind === "issue", "Only newsletters can be sent to the test inbox.");
        const to = process.env.PRESS_TEST_TO;
        check(to && /^[^\s@,]+@[^\s@,]+$/.test(to), "Configure one test inbox first.");
        const message = renderIssue(asIssue(d), SITE_CONFIG.url, "test");
        message.subject = "[TEST] " + message.subject;
        await mailer()(to, message);
        return redirect("/admin/editor/" + id + "?tested=1");
      } else {
        check(d.state === "draft", "AI assistance applies to drafts only.");
        const intro = await suggest(article(d).body);
        await rows(
          "INSERT INTO press.desk_settings(name,value) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET value=excluded.value",
          ["suggestion:" + id + ":" + d.revision, intro],
        );
      }
      return redirect("/admin/editor/" + id + "?saved=1");
    }
    if (action === "suppress") {
      check(val("confirm") === "yes", "Confirm the unsubscribe first.");
      await rows(
        "UPDATE press.subscribers SET status='unsubscribed',suppressed_at=? WHERE id=? AND status='active'",
        [utc(), id],
      );
    } else if (action === "reward") {
      check(
        await one(
          `INSERT INTO press.desk_rewards(subscriber_id,granted)
     SELECT a.id,? FROM press.subscribers a WHERE a.id=? AND a.status='active' AND a.internal=0 AND
     (SELECT COUNT(*) FROM press.subscribers b WHERE b.referred_by=a.referral AND b.status='active' AND b.internal=0 AND b.verified_at IS NOT NULL)>=3
     ON CONFLICT DO NOTHING RETURNING subscriber_id`,
          [utc(), id],
        ),
        "Reward already recorded or fewer than three verified referrals.",
      );
    } else if (action === "lead") {
      const company = val("company"),
        email = val("email").toLowerCase();
      const { amount } = offer(val("placement"), val("run"));
      check(
        company &&
          company.length <= 120 &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
          email.length <= 254,
        "Enter a company and valid email.",
      );
      const lead = await one<{ id: number }>(
        "INSERT INTO press.sponsor_inquiries(company,email,brief,created_at,placement,run,amount) VALUES(?,?,?,?,?,?,?) RETURNING id",
        [company, email, val("brief").slice(0, 2000), utc(), val("placement"), val("run"), amount],
      );
      return redirect("/admin/sponsors/" + lead!.id);
    } else {
      const lead = await leadById(id);
      check(lead, "Unknown campaign.");
      if (action === "quote") {
        const { amount } = offer(val("placement"), val("run"));
        check(
          await one(
            "UPDATE press.sponsor_inquiries SET placement=?,run=?,amount=?,approved=0 WHERE id=? AND amount IS NULL RETURNING id",
            [val("placement"), val("run"), amount, id],
          ),
          "This campaign already has a quote.",
        );
      } else if (action === "update") {
        check(
          (stages.includes(val("stage")) && val("stage") !== "booked") ||
            (lead.stage === "booked" && val("stage") === "booked"),
          "Reserve dates to mark a deal booked.",
        );
        await rows("UPDATE press.sponsor_inquiries SET stage=?,next_contact=?,notes=? WHERE id=?", [
          val("stage"),
          val("follow") || null,
          val("notes").slice(0, 4000),
          id,
        ]);
      } else if (action === "book") {
        check(val("confirm") === "yes", "Confirm category conflicts have been checked.");
        await reserve(lead, val("start"));
      } else if (action === "release") {
        check(val("confirm") === "yes", "Confirm release.");
        await release(id);
      } else if (action === "creative")
        await approveCreative(lead, {
          company: lead.company,
          copy: val("copy"),
          second: val("second"),
          url: val("url"),
          label: val("label"),
        });
      else if (action === "checkout") await createCheckout(lead);
      else throw new InputError("Unknown action.");
      return redirect("/admin/sponsors/" + id + "?saved=1");
    }
    return redirect(fallback + "?saved=1");
  } catch (e) {
    if (!(e instanceof InputError))
      console.error("Admin action failed", action, e instanceof Error ? e.name : "unknown");
    return redirect(
      fallback +
        "?error=" +
        encodeURIComponent(
          e instanceof InputError
            ? e.message
            : "Could not complete that action. Check the service and try again.",
        ),
    );
  }
}
