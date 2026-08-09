import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";

export default function LandingPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center gap-10 px-6 py-16 text-center">
      <div>
        <h1 className="bg-gradient-to-b from-amber-300 to-amber-600 bg-clip-text text-5xl font-extrabold tracking-tight text-transparent sm:text-6xl">
          Courtside GM
        </h1>
        <p className="mt-3 text-lg text-neutral-400">Draft your squad. Outsmart the market.</p>
      </div>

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

      <p className="text-xs text-neutral-600">
        $25 budget &middot; 5 roster slots &middot; blind bids &middot; 7-game series
      </p>
    </main>
  );
}
