import type { Metadata } from "next";
import PoolDataGate from "@/components/players/PoolDataGate";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: "Beat my lineup — Courtside GM",
  description: "Someone challenged you to draft a better squad from the same player pool. Can you beat their lineup?",
  openGraph: {
    type: "website",
    siteName: "Courtside GM",
    title: "Beat my lineup — Courtside GM",
    description: "Someone challenged you to draft a better squad from the same player pool.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Beat my lineup — Courtside GM",
    description: "Someone challenged you to draft a better squad from the same player pool.",
  },
};

export default function ChallengeLayout({ children }: { children: React.ReactNode }) {
  return <PoolDataGate>{children}</PoolDataGate>;
}
