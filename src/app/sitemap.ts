import type { MetadataRoute } from "next";
import { listStories } from "@/db/repositories/stories";
import { SITE_CONFIG } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_CONFIG.url.replace(/\/$/, "");
  const items = await listStories({ limit: 50 });

  return [
    { url: `${baseUrl}/`, lastModified: new Date(), changeFrequency: "hourly", priority: 1 },
    { url: `${baseUrl}/forum`, lastModified: new Date(), changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/markets`, lastModified: new Date(), changeFrequency: "hourly", priority: 0.9 },
    ...items.map((s) => ({
      url: `${baseUrl}/story/${s.slug}`,
      lastModified: new Date(s.publishedAt),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
