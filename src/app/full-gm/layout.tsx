import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";

export const metadata: Metadata = pageMeta({
  path: "/full-gm",
  title: "Full GM — 13-Man NBA Roster Draft Game",
  description:
    "Draft a full 13-man NBA roster with a $100 budget: star, co-stars, starters and bench all count, and leftover money builds facilities. Best-of-7 sim.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
