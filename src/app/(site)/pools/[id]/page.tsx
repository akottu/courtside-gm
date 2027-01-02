import Title from "@/components/kit/Title";
import Eyebrow from "@/components/kit/Eyebrow";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { poolPage, poolPages } from "@/domain/players/poolPages";
import { pageMeta } from "@/app/_shared/seo";
import { RULES_HREF, SITE_URL } from "@/content/site";
import TierRating from "@/components/ui/TierRating";
import PoolPlayCallout from "@/components/progression/PoolPlayCallout";
import { eraLabel } from "@/domain/types";

export const dynamicParams = false;

export function generateStaticParams() {
  return poolPages().map((p) => ({ id: p.id }));
}

export function generateMetadata({ params }: { params: { id: string } }): Metadata {
  const pool = poolPage(params.id);
  if (!pool) return {};
  const top = Array.from(new Set(pool.players.map((p) => p.name)))
    .slice(0, 3)
    .join(", ");
  return pageMeta({
    path: `/pools/${pool.id}`,
    title: `${pool.name} NBA Draft Game`,
    description: `Draft from the ${pool.name} pool: ${pool.playerCount} NBA players including ${top}. Blind-bid $25 on a starting five, then play a best-of-7. Free, in your browser.`,
  });
}

const LIST = 60;

export default function PoolDetailPage({ params }: { params: { id: string } }) {
  const pool = poolPage(params.id);
  if (!pool) notFound();
  const shown = pool.players.slice(0, LIST);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Player pools", item: `${SITE_URL}/pools` },
      { "@type": "ListItem", position: 2, name: pool.name, item: `${SITE_URL}/pools/${pool.id}` },
    ],
  };
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pb-16 pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="text-sm font-semibold text-neutral-500">
        <Link href="/pools" className="hover:text-brand-400">
          Player pools
        </Link>{" "}
        · {pool.group}
      </nav>
      <header className="flex flex-col gap-2">
        <Title className="text-white" style={{ textWrap: "balance" }}>
          {pool.name} NBA Draft
        </Title>
        <p className="text-[15px] leading-relaxed text-neutral-300">
          {pool.description} {pool.playerCount} players. Each draft deals ten of them: you and your opponent get $25
          each to blind-bid on a starting five, then your teams play a simulated best-of-7 series.
        </p>
      </header>

      <PoolPlayCallout
        poolId={pool.id}
        name={pool.name}
        free={pool.unlock.free}
        how={pool.unlock.free ? "" : pool.unlock.how}
      />

      <section aria-labelledby="players-h" className="flex flex-col gap-2">
        <Eyebrow as="h2" className="text-neutral-400" id="players-h">
          {pool.players.length > LIST
            ? `Top ${LIST} of ${pool.players.length} ${pool.players.length > pool.playerCount ? "seasons" : "players"}`
            : "Players"}{" "}
          · by rating
        </Eyebrow>
        <div className="overflow-x-auto rounded-xl border border-neutral-800">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="bg-neutral-900 text-2xs uppercase tracking-wider text-neutral-500">
              <tr>
                <th className="px-3 py-2 font-bold">Player</th>
                <th className="px-3 py-2 text-right font-bold">Rating</th>
                <th className="px-3 py-2 font-bold">Pos</th>
                <th className="px-3 py-2 font-bold">{shown.every((p) => p.season) ? "Year" : "Year or era"}</th>
                <th className="px-3 py-2 font-bold">Team</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={`${p.id}-${p.season ?? ""}`} className="border-t border-neutral-800/70">
                  <td className="font-player px-3 py-2 font-semibold text-white">{p.name}</td>
                  <td className="px-3 py-2 text-right font-rating font-bold">
                    <TierRating rating={p.rating} />
                  </td>
                  <td className="px-3 py-2 font-badge text-neutral-400">{p.positions.join("/")}</td>
                  <td className="px-3 py-2 text-neutral-400">{eraLabel(p)}</td>
                  <td className="px-3 py-2 text-neutral-400">{p.teams[0] ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-neutral-500">
          Ratings are Courtside GM&apos;s own, 0–99, for drafting in this pool.
          {pool.players.length > pool.playerCount &&
            " Some players are here in more than one season; each draft deals one of them."}
        </p>
      </section>

      <nav className="flex flex-wrap gap-4 border-t border-neutral-800 pt-5 text-sm font-semibold text-neutral-400">
        <Link href="/pools" className="hover:text-brand-400">
          All player pools
        </Link>
        <Link href={RULES_HREF} className="hover:text-brand-400">
          Rules
        </Link>
        <Link href="/" className="hover:text-brand-400">
          Home
        </Link>
      </nav>
    </main>
  );
}
