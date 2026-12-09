import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/pick-auction",
  title: "Pick Auction — Bid for the Next Pick in an NBA Draft",
  description:
    "An NBA draft where you blind-bid for the next pick, not a player: win the round and take anyone left on the board. Against the CPU, a friend or online.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="pick-auction">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
