import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { cardFromParams } from "@/lib/share/card";

type Search = Record<string, string | string[] | undefined>;

function toParams(search: Search): URLSearchParams {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(search)) if (typeof v === "string") q.set(k, v);
  return q;
}

function titleFor(q: URLSearchParams): string {
  const card = cardFromParams(q);
  switch (card.kind) {
    case "result":
      return `${card.won ? "Won" : "Lost"} ${card.score} vs ${card.opponent} on Courtside GM`;
    case "challenge":
      return `#${card.rank} of ${card.of} in this week's Courtside GM challenge`;
    case "group-final":
      return card.place === 1 ? `Won a ${card.size}-GM draft on Courtside GM` : `Finished ${card.place} of ${card.size} on Courtside GM`;
    default:
      return "Courtside GM";
  }
}

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const q = toParams(searchParams);
  const title = titleFor(q);
  const description = "A blind-bid NBA draft: $25, five legends, then a 7-game series. Think you can beat this lineup?";
  const image = `/share/og?${q.toString()}`;
  return {
    title,
    description,
    openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** Where a shared result lands: the card, and a way in. */
export default function SharePage({ searchParams }: { searchParams: Search }) {
  const q = toParams(searchParams);
  const card = cardFromParams(q);
  const challenge = card.kind === "challenge";
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-6 px-5 py-10 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/share/og?${q.toString()}`}
          alt={titleFor(q)}
          width={1200}
          height={630}
          className="w-full rounded-2xl border border-neutral-800"
        />
        <h1 className="text-2xl font-extrabold text-white">Think you can beat that?</h1>
        <p className="text-sm text-neutral-400">
          Courtside GM is a blind-bid NBA draft. $25, five roster slots, then your lineup plays a 7-game series.
        </p>
        <div className="flex w-full max-w-sm flex-col gap-2">
          <Link href={challenge ? "/" : "/play/cpu"} className="rounded-xl bg-amber-500 py-3 font-bold text-black transition hover:bg-amber-400">
            {challenge ? "Play this week's challenge" : "Play now, free"}
          </Link>
          <Link href="/play/friends" className="rounded-xl border border-neutral-700 bg-neutral-800 py-3 font-bold text-neutral-300 transition hover:bg-neutral-700">
            Challenge a friend
          </Link>
        </div>
      </main>
    </>
  );
}
