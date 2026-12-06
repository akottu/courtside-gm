import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/playoff-run",
  title: "Playoff Run — 8-GM NBA Draft and Bracket",
  description:
    "You and 15 CPU GMs bid on one 80-player pool, then every team is seeded into a 16-team bracket of best-of-seven series.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="playoff-run">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
