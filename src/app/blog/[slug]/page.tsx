import { published } from "@/lib/press/editorial";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { postDate, readingTime } from "@/lib/publication";
import { CopyIssueLink } from "@/components/publication/IssuePreview";
import { WeeklySignup } from "@/components/publication/Newsletter";
import { Cover } from "@/components/publication/Publication";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
async function findPost({ params }: Props) {
  const { slug } = await params;
  const { posts } = await published();
  const post = posts.find((p) => p.slug === slug);
  if (!post) notFound();
  return post;
}
export async function generateMetadata(props: Props) {
  const post = await findPost(props);
  return {
    title: post.title,
    description: post.summary,
    openGraph: { type: "article", images: ["/dispatch/" + post.cover + ".svg"] },
  };
}
export default async function Article(props: Props) {
  const post = await findPost(props);
  const { posts } = await published();
  const nextPost = posts[(posts.findIndex((p) => p.slug === post.slug) + 1) % posts.length];
  return (
    <>
      <header className="letterhead reader-hero">
        <div className="shell">
          <div className="reader-nav">
            <Link href="/blog">
              <ArrowLeft size={16} />
              Archive
            </Link>
            <CopyIssueLink label="Article link" />
          </div>
          <div className="reader-lead">
            <div className="reader-heading">
              <p className="byline">
                <span />
                {post.category}
              </p>
              <h1>{post.title}</h1>
              <p className="reader-deck">{post.summary}</p>
              <div className="reader-author">
                <strong>Open Dev Society</strong>
                <span>·</span>
                <time dateTime={post.date}>{postDate(post)}</time>
                <span>·</span>
                {readingTime(post)}
              </div>
            </div>
            <Cover post={post} priority />
          </div>
        </div>
      </header>
      <div className="shell reader-grid">
        <article className="reader-prose blog-copy">
          {post.sections.map((section, i) => (
            <section id={"section-" + (i + 1)} key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((para) => (
                <p key={para}>{para}</p>
              ))}
            </section>
          ))}
          <div className="flex gap-6 border-t border-line pt-6">
            <Link href="/feed" className="section-link">
              Live feed&nbsp;<ArrowRight aria-hidden="true" size={16} className="inline-block shrink-0 align-[-0.15em]" />
            </Link>
            <Link href="/forum" className="section-link">
              Visit the forum&nbsp;<ArrowRight aria-hidden="true" size={16} className="inline-block shrink-0 align-[-0.15em]" />
            </Link>
          </div>
          {nextPost.slug !== post.slug && (
            <Link className="next-article" href={"/blog/" + nextPost.slug}>
              <span>
                Read next <ArrowRight size={16} />
              </span>
              <h2>{nextPost.title}</h2>
            </Link>
          )}
        </article>
        <aside className="blog-sidebar">
          <nav aria-label="In this article">
            <h2>In this article</h2>
            {post.sections.map((section, i) => (
              <a key={section.heading} href={"#section-" + (i + 1)}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {section.heading}
              </a>
            ))}
          </nav>
          <WeeklySignup />
        </aside>
      </div>
    </>
  );
}
