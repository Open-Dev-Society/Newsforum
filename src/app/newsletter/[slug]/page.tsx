import { ArrowRight } from "lucide-react";
import { published } from "@/lib/press/editorial";
import Link from "next/link";
import { SITE_CONFIG } from "@/lib/constants";
import { notFound } from "next/navigation";
import { firstIssue } from "@/newsletter/first-issue";
import { issuePath } from "@/lib/editions";
import { NewsletterCard } from "@/components/publication/Newsletter";

import { letter } from "@/newsletter/letter";
import { previewIssue } from "@/lib/sponsor-preview";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ sponsors?: string; answer?: string; feedback?: string }>;
};
async function findIssue({ params }: Props) {
  const { slug } = await params;
  const { editions } = await published();
  const issue = editions.find((item) => item.slug === slug);
  if (!issue) notFound();
  return issue;
}
export async function generateMetadata(props: Props) {
  const query = await props.searchParams;
  const issue = await findIssue(props);
  const url = issuePath(issue);
  const images =
    issue.slug === firstIssue.slug && !issue.sample
      ? [
          {
            url: "/dispatch/friday-merge-001.png",
            width: 1200,
            height: 630,
            alt: issue.title,
          },
        ]
      : undefined;
  return {
    robots:
      query?.sponsors || query?.answer || query?.feedback
        ? { index: false, follow: true }
        : undefined,
    title: issue.title,
    description: issue.intro,
    alternates: { canonical: url },
    openGraph: {
      type: "article" as const,
      url,
      title: issue.title,
      description: issue.intro,
      images,
    },
    twitter: {
      card: "summary_large_image" as const,
      title: issue.title,
      description: issue.intro,
      images,
    },
  };
}
export default async function NewsletterIssue(props: Props) {
  const query = await props.searchParams;
  const original = await findIssue(props);
  const view = query?.sponsors;
  const demo =
    view === "all" || view === "title" || view === "featured" || view === "exclusive"
      ? view
      : !view &&
          process.env.NODE_ENV === "development" &&
          original.slug === firstIssue.slug &&
          !original.sponsor &&
          !original.titleSponsor
        ? "all"
        : null;
  const issue = demo ? previewIssue(original, demo) : original;
  const { html } = letter(issue, SITE_CONFIG.url, {
    online: true,
    answer: query?.answer,
    feedback: query?.feedback,
  });
  return (
    <>
      <div className="bg-white px-4 pb-12 pt-8">
        <article className="merge-letter" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <div className="reading-column pb-10">
        <div className="issue-partner-links">
          <Link href="/sponsor#placements">
            Compare sponsorship plans{" "}
            <ArrowRight aria-hidden="true" size={16} className="shrink-0" />
          </Link>
          <Link href={issuePath(original) + "?sponsors=" + (demo ? "off" : "all")}>
            {demo ? "View reader edition" : "See both placements"}{" "}
            <ArrowRight aria-hidden="true" size={16} className="shrink-0" />
          </Link>
        </div>
        <NewsletterCard />
      </div>
    </>
  );
}
