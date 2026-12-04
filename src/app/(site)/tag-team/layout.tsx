import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import ModeGate from "@/components/modes/ModeGate";

export const metadata: Metadata = pageMeta({
  path: "/tag-team",
  title: "Tag Team — Draft an NBA Team With Friends",
  description:
    "Two teams of GMs draft one shared NBA roster each, bidding together from the team's money and planning in team chat, then play a best-of-7.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ModeGate mode="tag-team" fullScreen={false}>
      {children}
    </ModeGate>
  );
}
