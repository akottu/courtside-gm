import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/franchise-tag",
  title: "Franchise Tag — Tag a Player in Secret in an NBA Auction Draft",
  description:
    "A blind-bid NBA draft where each GM secretly tags one player: win your own tag at half price, or make the other GM pay double for theirs.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="franchise-tag">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
