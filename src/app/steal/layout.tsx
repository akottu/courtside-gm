import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/steal",
  title: "Steal — Take the Player They Just Won in an NBA Draft",
  description:
    "An NBA auction draft where you can steal a player the other side just won, twice a draft, for free, and the money they paid is gone. Against the CPU, a friend or online.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="steal">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
