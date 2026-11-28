import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";

export const metadata: Metadata = pageMeta({
  path: "/play/friends",
  title: "Custom Game — Draft Against Friends",
  description:
    "Set up any NBA draft mode your way: send a friend an invite link, challenge a GM, or play the CPU, with any player pool you've unlocked.",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
