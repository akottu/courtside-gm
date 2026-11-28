import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";

export const metadata: Metadata = pageMeta({
  path: "/career",
  title: "Story Mode — Draft Once, Play a Season",
  description:
    "Draft your NBA team once and carry it through a 5-game season of tougher opponents. Can one roster win the championship?",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
