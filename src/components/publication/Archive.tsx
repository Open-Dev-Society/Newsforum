"use client";

import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import type { Post } from "@/lib/publication";
import Link from "next/link";
import { type Edition, issueNumber, issuePath, issueMatches } from "@/lib/editions";
import { Articles } from "./Publication";

export function Archive({ posts, editions }: { posts: Post[]; editions: Edition[] }) {
  const [query, setQuery] = useState("");
  const issues = editions.filter((issue) => issueMatches(issue, query));
  const filtered = posts.filter((post) =>
    [post.title, post.category, post.summary]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <section>
      <div className="section-heading">
        <h1 className="page-title">Archive</h1>
        <label className="archive-search">
          <Search size={17} />
          <input
            type="search"
            aria-label="Search the archive"
            placeholder="Search archive"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {issues.length > 0 && (
        <div className="mb-9">
          <h2 className="section-title mb-2">Newsletter issues</h2>
          {issues.map((issue) => (
            <Link key={issue.slug} className="issue-result" href={issuePath(issue)}>
              <span>
                {issue.sample ? "Sample " : ""}№ {issueNumber(issue)}
              </span>
              {issue.title} <ArrowRight aria-hidden="true" size={16} className="ml-auto shrink-0 self-center" />
            </Link>
          ))}
        </div>
      )}
      {filtered.length > 0 && <h2 className="section-title mb-4">Blog posts</h2>}
      {filtered.length ? (
        <Articles items={filtered} />
      ) : issues.length ? null : (
        <div className="my-14 text-center">
          <p>No matching posts or issues.</p>
          <button className="section-link mt-2" onClick={() => setQuery("")}>
            Clear search
          </button>
        </div>
      )}
    </section>
  );
}
