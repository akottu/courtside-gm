import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/snake-draft",
  title: "Snake Draft — An NBA Draft With No Money, Just Picks",
  description:
    "No budget, no bids. Twelve all-time players on the board, a coin flip for the first pick, then you and the CPU snake through the draft 1-2-2-2-2-1.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="snake-draft">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
