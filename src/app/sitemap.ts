import type { MetadataRoute } from "next";
import { poolPages } from "@/domain/players/poolPages";
import { SITE_URL } from "@/content/site";

/**
 * Every public page worth finding in search. One player's games, matches,
 * profiles and results are left out (they're marked noindex).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date().toISOString();
  const page = (
    path: string,
    priority: number,
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] = "weekly",
  ) => ({ url: `${SITE_URL}${path}`, lastModified: now, changeFrequency, priority });

  return [
    page("", 1.0, "daily"),
    page("/draft", 0.9, "daily"),
    page("/how-to-play", 0.9, "monthly"),
    page("/play/new", 0.8, "daily"),
    page("/play/cpu", 0.8),
    page("/franchise", 0.8, "daily"),

    // Modes
    ...[
      "blacktop",
      "full-gm",
      "deficit",
      "mystery",
      "nomination",
      "sunk-cost",
      "x-factor",
      "second-price",
      "give-and-take",
      "luxury-tax",
      "steal",
      "bidding-war",
      "sealed-list",
      "read-the-room",
      "tag-team",
      "package-deal",
      "falling-price",
      "downhill",
      "one-man-show",
      "snake-draft",
      "locker-room",
      "pick-auction",
      "stock-market",
      "gauntlet",
      "cinderella",
      "survivor",
      "perfect-team",
      "higher-lower",
      "playoff-run",
      "beat-the-number",
      "rescue-job",
      "the-cut",
    ].map((m) => page(`/${m}`, 0.7)),

    // Player pools
    page("/pools", 0.8),
    ...poolPages().map((p) => page(`/pools/${p.id}`, 0.6, "monthly")),

    page("/dev-notes", 0.5),
    page("/privacy", 0.2, "yearly"),
    page("/terms", 0.2, "yearly"),
  ];
}
