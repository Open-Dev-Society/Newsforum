import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import Image from "next/image";
import { posts, postDate, readingTime, type Post } from "@/lib/publication";
import { editions, issuePath } from "@/lib/editions";
import { SITE_CONFIG } from "@/lib/constants";
import { SignupForm } from "./Newsletter";

export function Letterhead({ latest = editions[0] } = {}) {
  return (
    <section className="letterhead">
      <div className="shell intro">
        <div className="intro-copy">
          <p className="edition-byline">
            <Mail size={16} strokeWidth={1.8} aria-hidden="true" />
            <strong>{SITE_CONFIG.newsletterName}</strong>
            <span aria-hidden="true" />
            Open Dev Society
          </p>
          <h1>
            This week in tech
            <br />
            <em>explained</em>
            <span>.</span>
          </h1>
          <p className="intro-summary">
            Every Friday, get the week’s biggest stories in{" "}
            <strong>AI, software and open source</strong>. We dig into the numbers, explain how the
            tech works and give you something to try.
          </p>
          <SignupForm />
          <div className="intro-links">
            <Link href={issuePath(latest)}>
              Read {latest.sample ? "a sample" : "the latest"} issue
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <span aria-hidden="true">·</span>
            <span>Unsubscribe anytime</span>
          </div>
        </div>
        <Image className="desk" priority src="/dispatch/desk.svg" alt="" width={640} height={472} />
      </div>
    </section>
  );
}

export function Cover({ post, priority = false }: { post: Post; priority?: boolean }) {
  return (
    <Image
      className="post-cover"
      src={"/dispatch/" + post.cover + ".svg"}
      alt=""
      width={600}
      height={348}
      priority={priority}
    />
  );
}

export function Articles({ items = posts }: { items?: Post[] }) {
  return (
    <div className="article-grid">
      {items.map((post, i) => (
        <article key={post.slug}>
          <Link href={"/blog/" + post.slug} className="post-link">
            <div className="cover-frame">
              <Cover post={post} priority={i < 3} />
            </div>
            <div className="post-meta">
              <span>{post.category}</span>
              <span aria-hidden>·</span>
              <time dateTime={post.date}>{postDate(post)}</time>
            </div>
            <h3>{post.title}</h3>
            <p>{post.summary}</p>
            <span className="read-time">{readingTime(post)}</span>
          </Link>
        </article>
      ))}
    </div>
  );
}

export function RecentArticles({ items = posts }: { items?: Post[] }) {
  return (
    <section className="shell latest">
      <div className="section-heading">
        <h2>Engineering notes</h2>
        <Link href="/blog" className="archive-link">
          View archive
        </Link>
      </div>
      <Articles items={items.slice(0, 3)} />
    </section>
  );
}
