import Link from "next/link";
import { FRIEND_HREF } from "@/domain/modes/catalog";
import Icon from "@/components/ui/Icon";
import TagVsCpusButton from "@/components/group/TagVsCpusButton";
import { GROUP_MODE_COLOR } from "@/domain/modes/modes";
import { GROUP_MAX, GROUP_MIN } from "@/domain/pvp/groupDraft";
import { TAG_TEAM_BUDGET, teamShares } from "@/domain/pvp/tagTeam";

/**
 * Tag Team, a group game: two teams of GMs each draft one shared roster from
 * the team's money, bidding together, then play a best-of-7
 * (src/domain/pvp/tagTeam). Against the CPU, in the Online lobby (2v2), or set
 * up in Custom Game with any split.
 */
export default function TagTeamPage() {
  const steps = [
    [
      "Pick your sides",
      `Two teams, 2v2, 3v4 or any split. Each team gets $${TAG_TEAM_BUDGET}, split evenly: two GMs get $${teamShares(2)[0]} each, four get $${teamShares(4)[0]}.`,
    ],
    [
      "Bid together",
      "Players come up one at a time. Every GM bids from their own share, your team's bid is the total, and the higher total wins. Each GM pays what they put in.",
    ],
    ["Talk it over", "Your team has its own chat that the other team can't see. Plan who to chase and who chips in."],
    ["One roster, one series", "Each team fills one shared starting five, then the two teams play a best-of-7."],
  ];
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-16 pt-6">
      <header className="flex flex-col gap-2">
        <p className="text-3xs font-bold uppercase tracking-widest" style={{ color: GROUP_MODE_COLOR }}>
          Group game · {GROUP_MIN}–{GROUP_MAX} GMs on two teams
        </p>
        <h1 className="flex items-center gap-2 text-3xl font-extrabold text-white">
          <Icon name="handshake" style={{ color: GROUP_MODE_COLOR }} /> Tag Team
        </h1>
        <p className="text-[15px] leading-relaxed text-neutral-300">
          Draft as a team: pool your money, split the stars, and argue about the fifth starter in your own team chat.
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
          You and a CPU partner against two CPU GMs. Bid on each player as it comes up; your partner chips in its share.
        </p>
        <TagVsCpusButton />
      </div>
      <div className="flex flex-col gap-3 rounded-[18px] border border-neutral-800 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-neutral-300">
          Or invite friends and pick teams in the lobby (fill any empty seats with CPU GMs), or join the 2v2 Online
          lobby from New game. Rated on whether your team wins.
        </p>
        <Link
          href={`${FRIEND_HREF}&mode=tag-team`}
          className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-[14px] border border-neutral-700 px-5 text-[15px] font-extrabold text-neutral-100 transition hover:bg-white/5"
        >
          Set up with friends
        </Link>
      </div>
    </main>
  );
}
