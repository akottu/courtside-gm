import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gauntlet",
  description:
    "How far can you go? Draft and win against a tougher CPU every round. One series lost and your streak is over. Fresh draft every round.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
