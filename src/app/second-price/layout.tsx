import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/second-price",
  title: "Second Price — Vickrey Auction NBA Draft",
  description:
    "The top bid wins but pays the runner-up's bid, so bid what an NBA player is really worth. A second-price auction draft against the CPU.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="second-price">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
