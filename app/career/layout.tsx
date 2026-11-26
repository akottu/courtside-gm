import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Story Mode — Draft Once, Play a Season",
  description:
    "Draft your team once and carry them through a 5-game season of escalating difficulty. Can you win the championship with one roster?",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
