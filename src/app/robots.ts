import type { MetadataRoute } from "next";
import { SITE_URL } from "@/content/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Don't index internal API routes or auth callback
        // (AI search crawlers are welcome too: GPTBot, ClaudeBot, PerplexityBot and the rest.)
        disallow: ["/api/", "/auth/", "/admin/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
