import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/locker-room",
  title: "Locker Room — Build a Team, Not a List",
  description:
    "An NBA auction draft where famous duos, rivals, ring culture, eras and bargains add power, and too many stars cost it. Against the CPU, a friend or online.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="locker-room">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
