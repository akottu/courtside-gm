import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/connections",
  title: "Connections — Daily NBA Player Groups Puzzle",
  description:
    "Sixteen NBA players, four hidden groups: a team, an era, an honor and a kind of player. Find them with four mistakes to spare. A new puzzle every day.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PoolDataGate>{children}</PoolDataGate>;
}
