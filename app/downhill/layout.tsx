import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Downhill",
  description:
    "Every bid must be lower than your last one. Spend big early on a star, or start low and never go higher.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
