import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";

export const metadata: Metadata = pageMeta({
  path: "/gauntlet",
  title: "Gauntlet — How Many NBA Drafts Can You Win in a Row?",
  description:
    "Draft and win against a tougher CPU every round, Rookie to Legend. Lose one series and your streak is over. A fresh pool every round.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
