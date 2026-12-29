import Link from "next/link";
import { FRIEND_HREF } from "@/domain/modes/catalog";
import Icon from "@/components/ui/Icon";
import { groupRules } from "@/domain/modes/groupRules";
import SealedVsCpusButton from "@/components/group/SealedVsCpusButton";
import { GROUP_MODE_COLOR } from "@/domain/modes/modes";
import { GROUP_MAX, ROOM_MIN } from "@/domain/pvp/groupDraft";

/** The example on the page: five bids on one player, low to high, and the middle one wins. */
const EXAMPLE = [
  { who: "Rookie", bid: 2 },
  { who: "You", bid: 4 },
  { who: "Pro", bid: 6 },
  { who: "Starter", bid: 9 },
  { who: "Legend", bid: 15 },
];

/**
 * Read the Room, a group game: one player at a time, bids hidden, and each
 * player goes to the middle bid, not the highest (src/domain/pvp/groupDraft,
 * rule "median"); every bid is shown before the next one, then a playoff bracket
 * decides it. Against seven CPU GMs, in the Online lobby, or set up in Custom Game.
 */
export default function ReadTheRoomPage() {
  const steps = groupRules("read-the-room") ?? [];
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-16 pt-6">
      <header className="flex flex-col gap-2">
        <p className="text-3xs font-bold uppercase tracking-widest" style={{ color: GROUP_MODE_COLOR }}>
          Group game · {ROOM_MIN}–{GROUP_MAX} GMs
        </p>
        <h1 className="flex items-center gap-2 text-3xl font-title font-extrabold text-white">
          <Icon name="my_location" style={{ color: GROUP_MODE_COLOR }} /> Read the Room
        </h1>
        <p className="text-[15px] leading-relaxed text-neutral-300">
          Bid too high and you&apos;re above the middle; too low and you&apos;re under it. To land a player you have to
          guess what the room will pay, not just outbid it.
        </p>
      </header>

      <ol className="flex flex-col gap-2">
        {steps.map(({ title, text }, i) => (
          <li key={title} className="flex gap-3 rounded-2xl border border-neutral-800 bg-surface p-4">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-black text-neutral-950"
              style={{ background: GROUP_MODE_COLOR }}
            >
              {i + 1}
            </span>
            <div>
              <p className="font-bold text-white">{title}</p>
              <p className="text-sm text-neutral-400">{text}</p>
            </div>
          </li>
        ))}
      </ol>

      <figure className="rounded-2xl border border-neutral-800 bg-surface p-4">
        <figcaption className="mb-3 text-sm font-bold text-white">For example: five bids on one player</figcaption>
        <ol className="flex flex-wrap items-end gap-2" aria-label="Bids from low to high">
          {EXAMPLE.map(({ who, bid }, i) => {
            const middle = i === Math.floor((EXAMPLE.length - 1) / 2);
            return (
              <li
                key={who}
                className={`flex min-w-16 flex-1 flex-col items-center rounded-xl border px-2 py-2 ${
                  middle ? "border-2 bg-white/5" : "border-neutral-800"
                }`}
                style={middle ? { borderColor: GROUP_MODE_COLOR } : undefined}
              >
                <span className="font-money text-lg font-extrabold text-white">${bid}</span>
                <span className="text-2xs text-neutral-400">{who}</span>
                {middle && (
                  <span
                    className="mt-1 text-4xs font-bold uppercase tracking-wider"
                    style={{ color: GROUP_MODE_COLOR }}
                  >
                    Middle · wins
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm text-neutral-400">
          The Pro gets him for $6. The Legend&apos;s $15 was too high and your $4 too low.
        </p>
      </figure>

      <div className="flex flex-col gap-3 rounded-[18px] border border-neutral-800 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-neutral-300">
          Against seven CPU GMs, one at each level from Rookie to Legend, one player at a time.
        </p>
        <SealedVsCpusButton mode="read-the-room" />
      </div>
      <div className="flex flex-col gap-3 rounded-[18px] border border-neutral-800 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-neutral-300">
          Or invite friends (fill any empty seats with CPU GMs), or join the Online lobby from New game. Rated by where
          you finish, against the people and CPU GMs in it.
        </p>
        <Link
          href={`${FRIEND_HREF}&mode=read-the-room`}
          className="font-button inline-flex min-h-12 shrink-0 items-center justify-center rounded-[14px] border border-neutral-700 px-5 text-[15px] font-extrabold text-neutral-100 transition hover:bg-white/5"
        >
          Set up with friends
        </Link>
      </div>
    </main>
  );
}
