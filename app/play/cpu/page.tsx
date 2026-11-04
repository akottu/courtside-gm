import Link from "next/link";
import Leaderboard from "@/components/Leaderboard";
import PageHeading from "@/components/play/PageHeading";
import SiteHeader from "@/components/SiteHeader";
import { CATEGORIES } from "@/lib/categories";

export default function CpuPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-8 px-5 py-10">
        <PageHeading title="vs CPU" subtitle="Pick a player pool and start bidding. No sign-in needed." />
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
        <Leaderboard />
      </main>
    </>
  );
}
