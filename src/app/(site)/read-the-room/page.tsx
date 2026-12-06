import Link from "next/link";
import { FRIEND_HREF } from "@/domain/modes/catalog";
import Icon from "@/components/ui/Icon";
import SealedVsCpusButton from "@/components/group/SealedVsCpusButton";
import { GROUP_MODE_COLOR } from "@/domain/modes/modes";
import { GROUP_MAX, ROOM_MIN } from "@/domain/pvp/groupDraft";
import { STARTING_BUDGET } from "@/domain/types";

/**
 * Read the Room, a group game: Sealed List's lists, but each player goes to the
 * median bid, not the highest (src/domain/pvp/groupDraft, rule "median"), then a
 * round robin decides it. Against seven CPU GMs, in the Online lobby, or set up
 * in Custom Game.
 */
export default function ReadTheRoomPage() {
  const steps = [
    ["Everyone gets the same pool", `One shared pool, five players per GM, and $${STARTING_BUDGET} each.`],
    [
      "Hand in your list",
      "A bid on every player, or a pass, before anyone sees anything. Nothing changes once it's in.",
    ],
    [
      "The median bid wins",
      "When the last list is in, players come up in pool order and each goes to the middle bid of those made (the lower middle one on an even count), at that price. A tie there goes to whoever has more money left.",
    ],
    [
      "Everyone plays everyone",
      "Every team plays every other in a best-of-7. Most series won takes it; point differential breaks ties.",
    ],
  ];
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-16 pt-6">
      <header className="flex flex-col gap-2">
        <p className="text-3xs font-bold uppercase tracking-widest" style={{ color: GROUP_MODE_COLOR }}>
          Group game · {ROOM_MIN}–{GROUP_MAX} GMs
        </p>
        <h1 className="flex items-center gap-2 text-3xl font-extrabold text-white">
          <Icon name="my_location" style={{ color: GROUP_MODE_COLOR }} /> Read the Room
        </h1>
        <p className="text-[15px] leading-relaxed text-neutral-300">
          Bid too high and you&apos;re above the middle; too low and you&apos;re under it. To land a player you have to
          guess what the room will pay, not just outbid it.
        </p>
      </header>

      <ol className="flex flex-col gap-2">
        {steps.map(([title, text], i) => (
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

      <div className="flex flex-col gap-3 rounded-[18px] border border-neutral-800 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-neutral-300">
          Against seven CPU GMs, one at each level from Rookie to Legend: it plays out as soon as your list is in.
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
          className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-[14px] border border-neutral-700 px-5 text-[15px] font-extrabold text-neutral-100 transition hover:bg-white/5"
        >
          Set up with friends
        </Link>
      </div>
    </main>
  );
}
