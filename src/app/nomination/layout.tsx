import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/nomination",
  title: "Nomination Draft — Choose Who Goes Up for Bid",
  description:
    "Take turns with your opponent choosing which NBA player goes up for bid. Bait them into overspending, then grab who you really want.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="nomination">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
