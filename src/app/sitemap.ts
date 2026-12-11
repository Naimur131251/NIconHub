import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

/**
 * Bounded sitemap: main public pages only. Individual icon pages
 * (/icon/[prefix]/[name], ~592k of them) are intentionally NOT listed —
 * they are discoverable through internal links and search.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const now = new Date();
  const pages: Array<{
    path: string;
    priority: number;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  }> = [
    { path: "/", priority: 1, changeFrequency: "daily" },
    { path: "/collections", priority: 0.9, changeFrequency: "weekly" },
    { path: "/community", priority: 0.9, changeFrequency: "daily" },
    { path: "/create", priority: 0.8, changeFrequency: "monthly" },
    { path: "/about", priority: 0.6, changeFrequency: "monthly" },
    { path: "/licenses", priority: 0.6, changeFrequency: "monthly" },
    { path: "/privacy", priority: 0.4, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.4, changeFrequency: "yearly" },
  ];
  return pages.map((p) => ({
    url: `${base}${p.path}`,
    lastModified: now,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
