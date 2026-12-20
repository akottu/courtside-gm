import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/give-and-take",
  title: "Give and Take — Win the Pair, Hand Them the Rest",
  description:
    "Five pairs of NBA players, one per position, all shown up front. Win a bid and the better one is yours; the other goes to your opponent.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="give-and-take">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
