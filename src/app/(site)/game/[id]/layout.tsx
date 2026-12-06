import type { Metadata } from "next";
import { privatePage } from "@/app/_shared/seo";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = privatePage(
  "Saved game",
  "A finished Courtside GM draft: both lineups, every game and the series result.",
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PoolDataGate>{children}</PoolDataGate>;
}
