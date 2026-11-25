import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Don't index internal API routes or auth callback
        disallow: ["/api/", "/auth/", "/admin/"],
      },
    ],
    sitemap: "https://www.courtsidegm.com/sitemap.xml",
  };
}
