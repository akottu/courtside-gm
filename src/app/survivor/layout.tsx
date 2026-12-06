import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = pageMeta({
  path: "/survivor",
  title: "Survivor — How Long Can One NBA Draft Last?",
  description:
    "Draft one team and keep it winning. After every series your best player retires and you sign a leftover in his place.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="survivor">
      <PoolDataGate>{children}</PoolDataGate>
    </ModeGate>
  );
}
