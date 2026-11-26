import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Blacktop 3v3 — Street Basketball Draft",
  description:
    "Draft 3 players with a $15 budget for a street-style 3v3 game to 21. Guard, Wing, Big — build the perfect pickup squad.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
