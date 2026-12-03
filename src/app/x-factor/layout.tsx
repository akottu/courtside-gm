import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";

export const metadata: Metadata = pageMeta({
  path: "/x-factor",
  title: "X-Factor — NBA Draft With Player Traits",
  description:
    "A blind-bid NBA draft where every player carries a trait that can swing a game. Bid on the traits as much as the ratings.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ModeGate mode="xfactor">{children}</ModeGate>;
}
