import { one } from "@/lib/press/store";
import { CATEGORIES, SITE_CONFIG } from "@/lib/constants";
export const metadata = {
  title: "Email preferences",
  robots: { index: false, follow: false },
  referrer: "same-origin",
};
export default async function Preferences({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; saved?: string }>;
}) {
  const token = (await searchParams).token || "";
  const sub = /^[a-f0-9]{64}$/.test(token)
    ? await one<{ topics_json: string; referral: string }>(
        "SELECT topics_json,referral FROM press.subscribers WHERE preferences_token=? AND status='active'",
        [token],
      )
    : null;
  if (!sub)
    return (
      <div className="shell py-16">
        Use the preferences link in your latest email to update an active subscription.
      </div>
    );
  const topics = JSON.parse(sub.topics_json);
  return (
    <div className="mx-auto max-w-xl px-5 py-14">
      <h1 className="page-title">Email preferences</h1>
      <p className="mt-4 text-muted">
        Choose topics for special editions. The Friday Merge still arrives weekly.
      </p>
      <form action="/api/press/preferences" method="post" className="my-7 space-y-4">
        <input type="hidden" name="token" value={token} />
        <div className="grid grid-cols-2 gap-4">
          {CATEGORIES.map((c) => (
            <label key={c}>
              <input
                className="mr-2"
                type="checkbox"
                name="topic"
                value={c}
                defaultChecked={topics.includes(c)}
              />
              {c}
            </label>
          ))}
        </div>
        <button className="primary-button">Save preferences</button>
        {(await searchParams).saved && <p role="status">Preferences saved.</p>}
      </form>
      <h2 className="font-serif text-2xl font-semibold">Invite a friend</h2>
      <p className="my-2 text-sm text-muted">Share this link to recommend The Friday Merge.</p>
      <input
        aria-label="Referral link"
        readOnly
        className="field w-full select-all"
        value={SITE_CONFIG.url.replace(/\/$/, "") + "/newsletter?ref=" + sub.referral}
      />
    </div>
  );
}
