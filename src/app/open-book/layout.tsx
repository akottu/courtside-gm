import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/open-book",
  title: "Open Book — See the Whole NBA Draft Pool",
  description:
    "See every NBA player in the pool and the order they come up, then plan every bid. An auction draft against the CPU with nothing hidden.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="open-book">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
