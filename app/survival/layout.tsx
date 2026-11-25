import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Survival",
  description: "How long can you last? Draft and win against a tougher CPU every round. One series lost and your streak is over. Fresh draft every round.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
