import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/site/SiteHeader";
import { poolPages } from "@/domain/players/poolPages";
import { pageMeta } from "@/app/_shared/seo";

export const metadata: Metadata = pageMeta({
  path: "/pools",
  title: "NBA Player Pools — Draft by Era, Team, Award and More",
  description:
    "Every Courtside GM player pool: Hall of Famers, MVPs, team legends, decades, rivalries and more. Pick a pool and blind-bid on a starting five.",
});

export default function PoolsPage() {
  const pools = poolPages();
  const groups = Array.from(new Set(pools.map((p) => p.group)));
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 pb-16 pt-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold text-white">NBA player pools</h1>
          <p className="max-w-2xl text-[15px] leading-relaxed text-neutral-300">
            Every draft is dealt from one pool. {pools.length} pools, from today&apos;s stars to 1960s legends, every
            franchise&apos;s greats, award winners and rivalries. Some are free from the start; the rest unlock as you
            win.
          </p>
        </header>
        {groups.map((g) => (
          <section key={g} aria-labelledby={`g-${g}`} className="flex flex-col gap-2.5">
            <h2 id={`g-${g}`} className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">
              {g}
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {pools
                .filter((p) => p.group === g)
                .map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/pools/${p.id}`}
                      className="flex h-full flex-col gap-1 rounded-xl border border-neutral-800 bg-[#121212] p-3.5 transition hover:border-neutral-600"
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="font-bold text-white">{p.name}</span>
                        <span className="shrink-0 text-[11px] font-semibold text-neutral-500">
                          {p.players.length} players{p.unlock.free ? " · free" : ""}
                        </span>
                      </span>
                      <span className="text-xs leading-snug text-neutral-400">{p.description}</span>
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}
