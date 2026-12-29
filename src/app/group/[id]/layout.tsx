import type { Metadata } from "next";
import { inviteTitle, groupCard } from "@/server/share/matchCards";
import { shareDescription } from "@/domain/site/shareCards";
import PoolDataGate from "@/components/players/PoolDataGate";

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const card = await groupCard(params.id);
  const title = inviteTitle(card);
  const description = shareDescription(card);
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
