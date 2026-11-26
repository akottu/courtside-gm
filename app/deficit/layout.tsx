import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Deficit Draft — Underdog Challenge",
  description:
    "You get a random budget of $10-20 while the CPU gets the full $25. Can you build a winning roster with less money?",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
