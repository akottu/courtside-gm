import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/stock-market",
  title: "Stock Market — An NBA Draft Where Ratings Move",
  description:
    "A blind-bid NBA draft where player ratings rise and fall after every sale. Read the trend arrows, buy low, and close high: the series plays the closing ratings.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="stock-market">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
