import type { MetadataRoute } from "next";

/**
 * Dynamic sitemap for Courtside GM. Lists all public, crawlable pages.
 * Next.js serves this as /sitemap.xml automatically.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://www.courtsidegm.com";
  const now = new Date().toISOString();

  return [
    // Core pages
    { url: base, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${base}/draft`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/play/online`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/play/friends`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/play/cpu`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },

    // Game modes
    { url: `${base}/blacktop`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/full-gm`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/survival`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/playoff-run`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/career`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/mystery`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/nomination`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/sunk-cost`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },

    // Info / profile
    { url: `${base}/dev-notes`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/profile`, lastModified: now, changeFrequency: "daily", priority: 0.5 },
    { url: `${base}/results`, lastModified: now, changeFrequency: "daily", priority: 0.5 },
    { url: `${base}/tournament`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
  ];
}
