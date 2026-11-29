import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";

export const metadata: Metadata = pageMeta({
  path: "/tournament",
  title: "Daily Tournament",
  description: "Today's NBA draft tournament: one pool, a bracket of GMs, coins for the top finishers.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
