import { FriendSetupLink, GroupModeHeader, GroupModeSteps, GroupModeWay } from "@/components/group/GroupModeIntro";
import Eyebrow from "@/components/kit/Eyebrow";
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
      <GroupModeHeader
        eyebrow={
          <>
            Group game · {ROOM_MIN}–{GROUP_MAX} GMs
          </>
        }
        icon="my_location"
        name="Read the Room"
      >
        Bid too high and you&apos;re above the middle; too low and you&apos;re under it. To land a player you have to
        guess what the room will pay, not just outbid it.
      </GroupModeHeader>

      <GroupModeSteps steps={steps} />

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
                  <Eyebrow as="span" size="xs" className="mt-1" style={{ color: GROUP_MODE_COLOR }}>
                    Middle · wins
                  </Eyebrow>
                )}
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm text-neutral-400">
          The Pro gets him for $6. The Legend&apos;s $15 was too high and your $4 too low.
        </p>
      </figure>

      <GroupModeWay action={<SealedVsCpusButton mode="read-the-room" />}>
        Against seven CPU GMs, one at each level from Rookie to Legend, one player at a time.
      </GroupModeWay>
      <GroupModeWay action={<FriendSetupLink mode="read-the-room" />}>
        Or invite friends (fill any empty seats with CPU GMs), or join the Online lobby from New game. Rated by where
        you finish, against the people and CPU GMs in it.
      </GroupModeWay>
    </main>
  );
}
