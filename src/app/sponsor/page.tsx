import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ArrowDown, ChevronDown } from "lucide-react";
import { SponsorForm } from "@/components/publication/SponsorForm";
import { published } from "@/lib/press/editorial";
import { issuePath } from "@/lib/editions";
import { SITE_CONFIG } from "@/lib/constants";
import "./sponsor.css";

export const metadata = {
  title: `Sponsor ${SITE_CONFIG.newsletterName}`,
  description:
    "Compare sponsorship rates, preview your placement in The Friday Merge and send a campaign brief to Open Dev Society.",
};

const answers = [
  [
    "How many people will see my campaign?",
    "Ask for the latest subscriber count and recent send volumes in your brief. We’ll share the available figures before you commit. OpenStock’s 15,000+ users are a separate audience. Sponsorship doesn’t include a mailing to OpenStock users.",
  ],
  [
    "Can I choose my Fridays?",
    "Include preferred dates in your brief. We’ll check availability and category conflicts with you. A four-issue campaign runs on four agreed Fridays, and you can change the copy each week.",
  ],
  [
    "How can I measure results?",
    "Use your own campaign URL with UTM tags to measure visits and signups in your analytics. We’ll agree on the links before publication and share the published issue and send count afterward. We don’t guarantee clicks or share reader email addresses.",
  ],
  [
    "Can I sponsor a review or Repo of the Week?",
    "Our editors choose the stories, repositories and tips independently. We label all paid placements. For a product launch, we can help turn your use case into a concise sponsor message.",
  ],
  [
    "What happens after I inquire?",
    "Open Dev Society will review the fit and follow up by email to agree on dates, price and copy. You’ll approve the placement before publication. Submitting this form doesn’t reserve a date or charge you.",
  ],
];

export const dynamic = "force-dynamic";
export default async function Sponsor({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { editions } = await published();
  return (
    <>
      <header className="letterhead">
        <div className="shell partner-hero">
          <div>
            <p className="byline">
              <span />
              Partner with Open Dev Society
            </p>
            <h1>
              Sponsor{" "}
              <em>
                {SITE_CONFIG.newsletterName}
                <span>.</span>
              </em>
            </h1>
            <p className="partner-intro">
              Reach developers who follow AI, infrastructure and open source. Each Friday’s issue
              pairs a technical deep dive with analysis of the week’s most important releases.
            </p>
            <div className="partner-links">
              <a className="primary-button" href="#placements">
                View placements <ArrowDown size={16} />
              </a>
              <Link className="archive-link" href={issuePath(editions[0]) + "?sponsors=all"}>
                See both spaces in an issue
              </Link>
            </div>
          </div>
          <Image priority src="/dispatch/sponsor.svg" alt="" width={500} height={310} />
        </div>
      </header>
      <div className="shell partner-page">
        <div className="partner-proof">
          <div>
            <strong>15,000+</strong>
            <span>
              users on{" "}
              <a href={SITE_CONFIG.openStockUrl} target="_blank" rel="noopener noreferrer">
                OpenStock&nbsp;<ArrowUpRight aria-hidden="true" size={16} className="inline-block shrink-0 align-[-0.15em]" />
              </a>
              , built by our team
            </span>
          </div>
          <div>
            <strong>Every Friday</strong>
            <span>in the inbox and web archive</span>
          </div>
          <div>
            <strong>2 sponsors max</strong>
            <span>per issue, with clear labels</span>
          </div>
        </div>
        <SponsorForm issue={editions[0]} initialPlan={(await searchParams).plan} />
        <section className="partner-questions">
          <h2>Before you book</h2>
          <div>
            {answers.map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <ChevronDown size={18} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
