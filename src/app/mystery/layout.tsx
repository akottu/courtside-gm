import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";

export const metadata: Metadata = pageMeta({
  path: "/mystery",
  title: "Mystery Draft — Bid on Hidden NBA Players",
  description:
    "Players are hidden until they're won. Buy hints (position, era, team, tier, rating) with your budget before you bid. The CPU has to buy its hints too.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
