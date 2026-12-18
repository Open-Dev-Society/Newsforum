import { ArrowRight } from "lucide-react";
import { SITE_CONFIG } from "@/lib/constants";
import Link from "next/link";
import Image from "next/image";
import { issuePath, issueNumber } from "@/lib/editions";
import { IssuePreview } from "@/components/publication/IssuePreview";
import { SignupForm } from "@/components/publication/Newsletter";
export const dynamic = "force-dynamic";
export const metadata = {
  title: SITE_CONFIG.newsletterName,
  description: `Read ${SITE_CONFIG.newsletterName}, the weekly developer newsletter from ${SITE_CONFIG.name}.`,
};
import { published } from "@/lib/press/editorial";
export default async function Newsletter() {
  const { editions } = await published();
  return (
    <>
      <header className="letterhead edition-hero">
        <div className="shell">
          <Image src="/dispatch/bay.svg" alt="" width={540} height={160} priority />
          <h1>
            {SITE_CONFIG.newsletterName}
            <span>.</span>
          </h1>
          <p>
            What changed in AI, software and open source this week? Every Friday, we unpack the
            biggest story, check the claims against the evidence and show you what to try.
          </p>
          <SignupForm />
          <small>One free email a week. Unsubscribe anytime.</small>
        </div>
      </header>
      <IssuePreview issue={editions[0]} />
      <div className="shell">
        {editions.length > 1 && (
          <section className="mt-12">
            <div className="section-heading">
              <h2>Past issues</h2>
            </div>
            {editions.slice(1).map((issue) => (
              <Link className="issue-result" href={issuePath(issue)} key={issue.slug}>
                <span>{issue.sample ? "Sample" : "№ " + issueNumber(issue)}</span>
                {issue.title} <ArrowRight aria-hidden="true" size={16} className="ml-auto shrink-0 self-center" />
              </Link>
            ))}
          </section>
        )}
        <Link href="/sponsor" className="archive-link mt-8">
          Sponsor the newsletter
        </Link>
      </div>
    </>
  );
}
