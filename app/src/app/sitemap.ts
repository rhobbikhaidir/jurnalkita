import type { MetadataRoute } from "next";
import { listArticles } from "@/lib/db";
import { slugify } from "@/lib/citations";
import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const articles = await listArticles({ status: "published", sort: "newest" });
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/arsip`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/tentang`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${siteUrl}/submit`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${siteUrl}/cek-status`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  const articleRoutes: MetadataRoute.Sitemap = articles.map((art) => ({
    url: `${siteUrl}/artikel/${art.slug}`,
    lastModified: new Date(art.published_at || art.submitted_at),
    changeFrequency: "monthly",
    priority: 0.9,
  }));

  const authorMap = new Map<string, Date>();
  for (const art of articles) {
    const dt = new Date(art.published_at || art.submitted_at);
    for (const a of art.authors) {
      const slug = slugify(a.name);
      const prev = authorMap.get(slug);
      if (!prev || dt > prev) authorMap.set(slug, dt);
    }
  }

  const authorRoutes: MetadataRoute.Sitemap = Array.from(authorMap.entries()).map(
    ([slug, lastModified]) => ({
      url: `${siteUrl}/penulis/${slug}`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.7,
    })
  );

  return [...staticRoutes, ...articleRoutes, ...authorRoutes];
}
