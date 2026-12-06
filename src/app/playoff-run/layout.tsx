import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/playoff-run",
  title: "Playoff Run — 8-GM NBA Draft and Bracket",
  description:
    "Eight GMs blind-bid on one 40-player pool, then every team is seeded into a bracket of best-of-seven series. Play with friends or CPUs.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="playoff-run">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
