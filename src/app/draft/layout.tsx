import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/draft",
  title: "Play the NBA Draft Game — Blind Bid on Legends",
  description:
    "Free NBA draft game: $25 to blind-bid on five players, one at a time, against the CPU. Build the best lineup, then play a best-of-7 series.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PoolDataGate>{children}</PoolDataGate>;
}
