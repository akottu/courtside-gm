import Link from "next/link";
import Leaderboard from "@/components/Leaderboard";
import SiteHeader from "@/components/SiteHeader";
import WeeklyChallenge from "@/components/WeeklyChallenge";
import { CATEGORIES } from "@/lib/categories";

function ComingSoonCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-start rounded-2xl border border-neutral-900 bg-neutral-900/30 px-5 py-4 text-left opacity-60">
      <span className="text-base font-bold text-neutral-400">{title}</span>
      <span className="mt-0.5 text-xs text-neutral-600">{description}</span>
      <button
        type="button"
        disabled
        aria-disabled="true"
        className="mt-3 w-full cursor-not-allowed rounded-xl border border-neutral-800 bg-neutral-900 py-2 text-xs font-bold uppercase tracking-widest text-neutral-600"
      >
        Coming Soon
      </button>
    </div>
  );
}

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-10 px-6 py-12 text-center">
        <div>
          <h1 className="bg-gradient-to-b from-amber-300 to-amber-600 bg-clip-text text-5xl font-extrabold tracking-tight text-transparent sm:text-6xl">
            Courtside GM
          </h1>
          <p className="mt-3 text-lg text-neutral-400">Draft your squad. Outsmart the market.</p>
        </div>

        <WeeklyChallenge />

        <section className="w-full">
          <h2 className="mb-1 text-sm font-bold uppercase tracking-widest text-amber-400">Play vs CPU</h2>
          <p className="mb-3 text-xs text-neutral-600">Pick a player pool and start bidding.</p>
          <div className="grid w-full gap-3">
            {CATEGORIES.map((cat) => (
              <Link
                key={cat.id}
                href={`/draft?category=${cat.id}`}
                className="group flex w-full flex-col items-start rounded-2xl border border-neutral-800 bg-neutral-900/60 px-5 py-4 text-left transition hover:border-amber-500 hover:bg-neutral-900"
              >
                <span className="text-lg font-bold text-white group-hover:text-amber-400">{cat.name}</span>
                <span className="text-sm text-neutral-500">{cat.description}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="grid w-full gap-3 sm:grid-cols-2">
          <ComingSoonCard title="Play vs Human" description="Draft head-to-head against another GM." />
          <ComingSoonCard title="Live Match" description="Watch the series play out in real time." />
        </section>

        <Leaderboard />

        <p className="text-xs text-neutral-600">
          $25 budget &middot; 5 roster slots &middot; blind bids &middot; 7-game series
        </p>
      </main>
    </>
  );
}
