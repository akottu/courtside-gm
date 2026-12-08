import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/mulligan",
  title: "Mulligan — Call a Do-Over in an NBA Auction Draft",
  description:
    "A blind-bid NBA draft where, once a draft, you can cancel a sale you lost and bid on the player again, with both first bids showing. Against the CPU, a friend or online.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="mulligan">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
