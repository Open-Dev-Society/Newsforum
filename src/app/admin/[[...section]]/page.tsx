import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Brand } from "@/components/layout/Brand";
import { currentMember } from "@/lib/member";
import { adminIds } from "@/lib/press/store";
import { Overview, Audience, Community, Settings } from "../insights";
import { Editor, Editorial } from "../edition";
import { Deal, Sales } from "../sales";
import "../admin.css";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Publisher desk",
  robots: { index: false, follow: false },
  referrer: "same-origin" as const,
};
const tabs = [
  ["", "Overview"],
  ["newsletter", "Newsletter"],
  ["posts", "Posts"],
  ["subscribers", "Subscribers"],
  ["sponsors", "Sponsors"],
  ["community", "Community & agents"],
  ["settings", "Settings"],
];
export default async function Desk({
  params,
  searchParams,
}: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const q = await searchParams;
  const member = await currentMember();
  if (!member) redirect("/login?next=/admin");
  if (!adminIds().includes(member.id))
    return (
      <div className="publisher">
        <div className="desk-card">
          <Brand />
          <h1>Publisher access required</h1>
          <p>
            This account does not have publishing permissions. The site owner can add your account
            ID to PUBLICATION_ADMIN_IDS in the server environment.
          </p>
          <code>{member.id}</code>
          <p>
            <Link href="/">Return to Dear Localhost →</Link>
          </p>
        </div>
      </div>
    );
  const [tab = "", key, extra] = (await params).section || [];
  const id = Number(key || 0);
  if (
    extra ||
    (key && (!["editor", "sponsors"].includes(tab) || !Number.isSafeInteger(id) || id < 1))
  )
    notFound();
  const page = Math.min(Math.max(Math.floor(Number(q.page) || 0), 0), 100000);
  const content =
    tab === "" ? (
      <Overview />
    ) : tab === "subscribers" ? (
      <Audience filter={String(q.filter || "")} q={String(q.q || "").slice(0, 254)} page={page} />
    ) : tab === "editor" ? (
      <Editor id={id} post={q.kind === "post"} />
    ) : tab === "posts" || tab === "newsletter" ? (
      <Editorial post={tab === "posts"} />
    ) : tab === "sponsors" ? (
      id ? (
        <Deal id={id} />
      ) : (
        <Sales page={page} />
      )
    ) : tab === "community" ? (
      <Community />
    ) : tab === "settings" ? (
      <Settings />
    ) : (
      notFound()
    );
  return (
    <div className="publisher">
      <div className="desk-top">
        <Brand />
        <span>Publisher desk</span>
        <small>@{member.username}</small>
      </div>
      <nav aria-label="Publisher desk">
        {tabs.map(([slug, label]) => (
          <Link
            key={slug}
            href={slug ? "/admin/" + slug : "/admin"}
            aria-current={slug === tab ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {q.error ? (
        <p className="desk-notice" role="alert">
          {String(q.error).slice(0, 200)}
        </p>
      ) : q.saved || q.tested ? (
        <p role="status" className="desk-notice">
          {q.tested ? "Test accepted by the mail provider." : "Changes saved."}
        </p>
      ) : null}
      {content}
    </div>
  );
}
