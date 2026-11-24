import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "X-Factor Draft",
  description: "Every player comes with a trait — a buff or a nerf with a chance to fire each game. Custom Games only.",
  robots: { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
