import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";

export const metadata: Metadata = pageMeta({
  path: "/sealed-list",
  title: "Sealed List — Bid on Every NBA Player Up Front",
  description:
    "Hand in a bid on every player before the draft starts, then watch it play out against the CPU's list. Pure auction strategy.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ModeGate mode="sealed-list">{children}</ModeGate>;
}
