import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Nomination Draft — You Pick Who's Up",
  description:
    "Take turns with the CPU choosing which player goes up for bid. Bait it into overspending, then grab who you really want.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
