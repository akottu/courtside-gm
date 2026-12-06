import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/falling-price",
  title: "Falling Price — Live Dutch Auction NBA Draft",
  description:
    "Each NBA player's price ticks down live; the first GM to grab him pays that price. Beat a 3-2-1 countdown to take a star before the CPU does.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="falling-price">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
