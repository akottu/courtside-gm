import type { Metadata } from "next";
import { inviteTitle, matchCard } from "@/server/share/matchCards";
import PoolDataGate from "@/components/players/PoolDataGate";

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const card = await matchCard(params.id);
  const title = inviteTitle(card);
  const description =
    card.kind === "invite"
      ? "A blind-bid NBA draft: $25 each, five legends, then a 7-game series. Tap to join."
      : "A blind-bid NBA draft: $25, five legends, outbid your friends.";
  return {
    title,
    description,
    openGraph: { title, description },
    twitter: { title, description },
    robots: { index: false, follow: true },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PoolDataGate>{children}</PoolDataGate>;
}
