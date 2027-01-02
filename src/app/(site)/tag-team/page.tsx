import { FriendSetupLink, GroupModeHeader, GroupModeSteps, GroupModeWay } from "@/components/group/GroupModeIntro";
import { groupRules } from "@/domain/modes/groupRules";
import TagVsCpusButton from "@/components/group/TagVsCpusButton";
import { GROUP_MAX, GROUP_MIN } from "@/domain/pvp/groupDraft";

/**
 * Tag Team, a group game: two teams of GMs each draft one shared roster from
 * the team's money, bidding together, then play a best-of-7
 * (src/domain/pvp/tagTeam). Against the CPU, in the Online lobby (2v2), or set
 * up in Custom Game with any split.
 */
export default function TagTeamPage() {
  const steps = groupRules("tag-team") ?? [];
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-16 pt-6">
      <GroupModeHeader
        eyebrow={
          <>
            Group game · {GROUP_MIN}–{GROUP_MAX} GMs on two teams
          </>
        }
        icon="handshake"
        name="Tag Team"
      >
        Draft as a team: pool your money, split the stars, and argue about the fifth starter in your own team chat.
      </GroupModeHeader>

      <GroupModeSteps steps={steps} />

      <GroupModeWay action={<TagVsCpusButton />}>
        You and a CPU partner against two CPU GMs, each CPU at a random level. Bid on each player as it comes up; your
        partner chips in its share.
      </GroupModeWay>
      <GroupModeWay action={<FriendSetupLink mode="tag-team" />}>
        Or invite friends and pick teams in the lobby (fill any empty seats with CPU GMs), or join the 2v2 Online lobby
        from New game. Rated on whether your team wins.
      </GroupModeWay>
    </main>
  );
}
