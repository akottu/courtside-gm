import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";

export const metadata: Metadata = pageMeta({
  path: "/sealed-list",
  title: "Sealed List — A Group NBA Draft, Every Bid Up Front",
  description:
    "Three to eight GMs hand in a bid on every player before the draft starts. The lists settle the draft, then every team plays every other.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="sealed-list" fullScreen={false}>
      {children}
    </ModeGate>
  );
}
