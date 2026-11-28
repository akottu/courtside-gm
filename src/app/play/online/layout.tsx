import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";

export const metadata: Metadata = pageMeta({
  path: "/play/online",
  title: "Play Online — Rated 1v1 NBA Draft",
  description:
    "Rated 1v1 blind-bid NBA drafts against other GMs, a day a move. Every mode keeps its own rating, plus 8-GM group drafts that start when they fill.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
