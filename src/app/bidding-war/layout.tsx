import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/bidding-war",
  title: "Bidding War — A Live NBA Auction Draft Against the CPU",
  description:
    "No blind bids: you and the CPU raise $1 at a time on a short clock until one of you drops out. Build a 5-man NBA team and play the series.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="bidding-war">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
