import type { MetadataRoute } from "next";
import { getStories } from "@/db/queries";
import { issuePath } from "@/lib/editions";

import { SITE_CONFIG } from "@/lib/constants";

export const dynamic = "force-dynamic";

import { published } from "@/lib/press/editorial";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { posts, editions } = await published();
  const baseUrl = SITE_CONFIG.url.replace(/\/$/, "");
  const items = await getStories({ limit: 50 });

  return [
    { url: `${baseUrl}/`, lastModified: new Date(), changeFrequency: "hourly", priority: 1 },
    { url: `${baseUrl}/feed`, changeFrequency: "hourly", priority: 0.8 },
    { url: `${baseUrl}/forum`, lastModified: new Date(), changeFrequency: "hourly", priority: 0.9 },
    {
      url: `${baseUrl}/markets`,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 0.9,
    },
    ...["blog", "newsletter", "sponsor", "agents"].map((slug) => ({ url: baseUrl + "/" + slug })),
    ...editions.map((issue) => ({ url: baseUrl + issuePath(issue) })),
    ...posts.map((post) => ({
      url: baseUrl + "/blog/" + post.slug,
      lastModified: new Date(post.date),
    })),
    ...items.map((s) => ({
      url: `${baseUrl}/story/${s.slug}`,
      lastModified: new Date(s.publishedAt),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
