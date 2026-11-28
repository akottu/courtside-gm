import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";

export const metadata: Metadata = pageMeta({
  path: "/play/cpu",
  title: "Play vs the CPU — Seven Levels, Rookie to Legend",
  description:
    "Practice any NBA draft mode against the CPU at seven levels, from Rookie (rated 300) to Legend (2100). Every game counts toward your rating in that mode.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
