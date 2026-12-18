import Link from "next/link";
import { notFound } from "next/navigation";
import { Action, Empty, List, Title, DataTable } from "./ui";
import { asIssue, article, draftById, type Draft, nextFriday } from "@/lib/press/editorial";
import { rows, setting } from "@/lib/press/store";
import { CATEGORIES, SITE_CONFIG } from "@/lib/constants";
import { renderIssue } from "@/newsletter/message";
export async function Editorial({ post }: { post: boolean }) {
  const drafts = await rows<Draft>(
    "SELECT * FROM press.desk_editions WHERE kind=? ORDER BY updated DESC LIMIT 100",
    [post ? "post" : "issue"],
  );
  const pending = post
    ? []
    : await rows<{ issue: string; email: string; status: string; created_at: string }>(
        `SELECT d.issue,s.email,d.status,d.created_at FROM press.newsletter_deliveries d JOIN press.subscribers s ON s.id=d.subscriber_id WHERE d.status='review' OR (d.status='sending' AND d.created_at<?) ORDER BY d.created_at DESC LIMIT 40`,
        [new Date(Date.now() - 900000).toISOString()],
      );
  return (
    <>
      <Title
        title={post ? "Engineering posts" : "Newsletter"}
        description={
          post
            ? "Write and publish original articles."
            : "Review Friday editions before scheduling delivery."
        }
      >
        <Link className="desk-primary" href={post ? "/admin/editor?kind=post" : "/admin/editor"}>
          {post ? "Write a post" : "Write an issue"} ↗
        </Link>
      </Title>
      {!post && (
        <section className="desk-card desk-title">
          <div>
            <h2>This week’s research</h2>
            <p>
              Start with up to five links from the past week. Check the original announcements, then
              replace the editor notes with your analysis.
            </p>
          </div>
          <Action name="weekly" back="/admin/newsletter">
            <button>Prepare research draft</button>
          </Action>
        </section>
      )}
      {pending.length > 0 && (
        <section className="desk-card">
          <h2>Check provider receipts</h2>
          <p>
            These attempts are excluded from automatic retries. Check the provider log before
            resuming a paused issue.
          </p>
          <DataTable
            labels={["Issue", "Recipient", "Attempt · UTC", "State"]}
            data={pending.map((d) => [
              d.issue,
              d.email,
              d.created_at.slice(0, 16).replace("T", " "),
              d.status,
            ])}
          />
        </section>
      )}
      <section className="desk-card">
        <h2>Editorial queue</h2>
        {!drafts.length ? (
          <Empty>No drafts yet. New work stays private until you publish or schedule it.</Empty>
        ) : (
          <List
            items={drafts.map((d) => ({
              href: "/admin/editor/" + d.id,
              title: d.title,
              status: d.state,
              note:
                (d.scheduled || d.updated).slice(0, 16).replace("T", " ") +
                " UTC · " +
                (d.segment || "All readers"),
            }))}
          />
        )}
      </section>
    </>
  );
}
export async function Editor({ id, post }: { id: number; post: boolean }) {
  const d = id ? await draftById(id) : undefined;
  if (id && !d) notFound();
  const isPost = d ? d.kind === "post" : post;
  const back = "/admin/editor" + (id ? "/" + id : "");
  const doc = d ? article(d) : null;
  const message = d ? renderIssue(asIssue(d), SITE_CONFIG.url, "preview") : null;
  const suggestion = d ? await setting("suggestion:" + id + ":" + d.revision) : null;
  const editable = !d || d.state === "draft";
  const props = { id, revision: d?.revision, back };
  return (
    <>
      <Title
        title={isPost ? "Engineering post" : "Issue editor"}
        description={
          d
            ? "Revision " + d.revision + " · " + d.state + " · " + (d.segment || "All readers")
            : "Save a private draft to preview it."
        }
      >
        <Link href={isPost ? "/admin/posts" : "/admin/newsletter"}>← Editorial queue</Link>
      </Title>
      <div className="desk-split">
        <section className="desk-card">
          {editable ? (
            <Action name="draft" {...props}>
              <input type="hidden" name="kind" value={isPost ? "post" : "issue"} />
              <label>
                Title{!isPost ? " and primary subject" : ""}
                <input name="title" required maxLength={160} defaultValue={d?.title} />
              </label>
              {!isPost && (
                <div className="desk-pair">
                  <label>
                    Alternate subject (optional)
                    <input name="subjectB" maxLength={160} defaultValue={d?.subject_b} />
                  </label>
                  <label>
                    Audience
                    <select name="segment" defaultValue={d?.segment}>
                      <option value="">All active subscribers</option>
                      {CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              {suggestion && (
                <blockquote>
                  <strong>Suggested introduction</strong>
                  <p>{suggestion}</p>
                </blockquote>
              )}
              <label>
                Introduction
                <textarea
                  name="intro"
                  required
                  maxLength={1500}
                  rows={4}
                  defaultValue={doc?.intro}
                />
              </label>
              <label>
                Sections
                <textarea
                  name="body"
                  required
                  maxLength={50000}
                  rows={14}
                  defaultValue={doc?.body}
                  placeholder={
                    "## First heading\nWrite your first paragraph.\n\n## Second heading\nAdd another paragraph."
                  }
                />
              </label>
              <p>
                Start each heading with ## and a space.{" "}
                {isPost
                  ? "Use plain text for paragraphs."
                  : "End each section with an optional source URL on its own line. Alternate subjects split sends by subscriber ID."}
              </p>
              <button className="desk-primary">Save draft</button>
            </Action>
          ) : (
            <>
              <h2>{d.title}</h2>
              <p>{doc?.intro}</p>
              <p className="desk-copy">{doc?.body}</p>
            </>
          )}
        </section>
        <div className="desk-stack">
          {!d ? (
            <section className="desk-card">
              <h2>Preview</h2>
              <Empty>Your saved draft will appear here.</Empty>
            </section>
          ) : (
            <>
              <section className="desk-card">
                <h2>{isPost ? "Publish" : "Delivery"}</h2>
                {d.published && (
                  <Link href={(isPost ? "/blog/" : "/newsletter/") + d.slug}>
                    View publication ↗
                  </Link>
                )}
                {editable && (
                  <>
                    <p>Actions below use the last saved revision.</p>
                    {process.env.PRESS_AI_ENDPOINT && (
                      <Action name="assist" {...props}>
                        <p>
                          Send the saved section text to your configured AI service for an
                          introduction suggestion.
                        </p>
                        <button>Suggest introduction</button>
                      </Action>
                    )}
                    {isPost ? (
                      <Action name="publish" {...props}>
                        <button className="desk-primary">Publish article</button>
                      </Action>
                    ) : (
                      <>
                        <Action name="schedule" {...props}>
                          <label>
                            Friday delivery · UTC
                            <input
                              required
                              type="datetime-local"
                              name="when"
                              defaultValue={nextFriday().slice(0, 16)}
                            />
                          </label>
                          <label>
                            <input type="checkbox" name="confirm" value="yes" required /> I approve
                            this revision for {d.segment || "all active subscribers"} and the public
                            archive.
                          </label>
                          <p>
                            Approved sponsor copy is attached for that date. The scheduler must be
                            enabled to send.
                          </p>
                          <button className="desk-primary">Approve and schedule</button>
                        </Action>
                      </>
                    )}
                  </>
                )}
                {!isPost && (
                  <Action name="test" {...props}>
                    <button>Send to test inbox</button>
                  </Action>
                )}
                {d.scheduled && <p>{d.scheduled.slice(0, 16).replace("T", " ")} UTC</p>}
                {d.state === "scheduled" && !d.published && (
                  <Action name="cancel" {...props}>
                    <button>Return to draft</button>
                  </Action>
                )}
                {d.state === "review" && (
                  <Action name="resume" {...props}>
                    <p>Check provider logs first. Ambiguous attempts stay excluded.</p>
                    <button>Resume remaining sends</button>
                  </Action>
                )}
              </section>
              {!isPost && message && (
                <iframe
                  className="desk-email"
                  srcDoc={message.html}
                  sandbox=""
                  title="Saved newsletter preview"
                />
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
