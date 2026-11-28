import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/site/SiteHeader";
import { poolPage, poolPages } from "@/domain/players/poolPages";
import { pageMeta } from "@/app/_shared/seo";
import { SITE_URL } from "@/app/_shared/site";
import { getTier } from "@/domain/players/tiers";

export const dynamicParams = false;

export function generateStaticParams() {
  return poolPages().map((p) => ({ id: p.id }));
}

export function generateMetadata({ params }: { params: { id: string } }): Metadata {
  const pool = poolPage(params.id);
  if (!pool) return {};
  const top = pool.players
    .slice(0, 3)
    .map((p) => p.name)
    .join(", ");
  return pageMeta({
    path: `/pools/${pool.id}`,
    title: `${pool.name} NBA Draft Game`,
    description: `Draft from the ${pool.name} pool: ${pool.players.length} NBA players including ${top}. Blind-bid $25 on a starting five, then play a best-of-7. Free, in your browser.`,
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
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 pb-16 pt-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <nav className="text-sm font-semibold text-neutral-500">
          <Link href="/pools" className="hover:text-amber-400">
            Player pools
          </Link>{" "}
          · {pool.group}
        </nav>
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold text-white" style={{ textWrap: "balance" }}>
            {pool.name} NBA Draft
          </h1>
          <p className="text-[15px] leading-relaxed text-neutral-300">
            {pool.description} {pool.players.length} players. Each draft deals ten of them: you and your opponent get
            $25 each to blind-bid on a starting five, then your teams play a simulated best-of-7 series.
          </p>
        </header>

        <section className="flex flex-col gap-3 rounded-[18px] border border-amber-700 bg-[#1a1305] p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-neutral-200">
            {pool.unlock.free ? (
              <>Free to play, no sign-up needed.</>
            ) : (
              <>
                <span className="font-bold text-white">Unlocks as you play:</span> {pool.unlock.how}. Modern Day is free
                from your first game.
              </>
            )}
          </p>
          <Link
            href={pool.unlock.free ? `/draft?category=${pool.id}` : "/draft?category=modern-day"}
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-[14px] bg-amber-500 px-5 text-[15px] font-extrabold text-neutral-950 transition hover:bg-amber-400"
          >
            {pool.unlock.free ? `Draft ${pool.name}` : "Start with Modern Day"}
          </Link>
        </section>

        <section aria-labelledby="players-h" className="flex flex-col gap-2">
          <h2 id="players-h" className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
            {pool.players.length > LIST ? `Top ${LIST} of ${pool.players.length} players` : "Players"} · by rating
          </h2>
          <div className="overflow-x-auto rounded-xl border border-neutral-800">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="bg-neutral-900 text-[11px] uppercase tracking-wider text-neutral-500">
                <tr>
                  <th className="px-3 py-2 font-bold">Player</th>
                  <th className="px-3 py-2 text-right font-bold">Rating</th>
                  <th className="px-3 py-2 font-bold">Pos</th>
                  <th className="px-3 py-2 font-bold">Era</th>
                  <th className="px-3 py-2 font-bold">Team</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id} className="border-t border-neutral-800/70">
                    <td className="px-3 py-2 font-semibold text-white">{p.name}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold" style={{ color: getTier(p.rating).color }}>
                      {p.rating}
                    </td>
                    <td className="px-3 py-2 text-neutral-400">{p.positions.join("/")}</td>
                    <td className="px-3 py-2 text-neutral-400">{p.era}</td>
                    <td className="px-3 py-2 text-neutral-400">{p.teams[0] ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-neutral-500">
            Ratings are Courtside GM&apos;s own, 0–99, for drafting in this pool.
          </p>
        </section>

        <nav className="flex flex-wrap gap-4 border-t border-neutral-800 pt-5 text-sm font-semibold text-neutral-400">
          <Link href="/pools" className="hover:text-amber-400">
            All player pools
          </Link>
          <Link href="/how-to-play" className="hover:text-amber-400">
            How to play
          </Link>
          <Link href="/" className="hover:text-amber-400">
            Home
          </Link>
        </nav>
      </main>
    </>
  );
}
