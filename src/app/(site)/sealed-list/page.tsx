import { FriendSetupLink, GroupModeHeader, GroupModeSteps, GroupModeWay } from "@/components/group/GroupModeIntro";
import { groupRules } from "@/domain/modes/groupRules";
import SealedVsCpusButton from "@/components/group/SealedVsCpusButton";
import { GROUP_MAX, GROUP_MIN } from "@/domain/pvp/groupDraft";

/**
 * Sealed List, a group game: everyone hands in a bid on every player up front,
 * the lists settle the draft, then a round robin (src/domain/pvp/groupRoundRobin)
 * decides it. Played against seven CPU GMs, in the Online lobby, or set up in
 * Custom Game, where the host invites people or fills seats with CPU GMs.
 */
export default function SealedListPage() {
  const steps = groupRules("sealed-list") ?? [];
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 pb-16 pt-6">
      <GroupModeHeader
        eyebrow={
          <>
            Group game · {GROUP_MIN}–{GROUP_MAX} GMs
          </>
        }
        icon="edit_note"
        name="Sealed List"
      >
        The whole auction in one move. You can&apos;t react to anyone, so it&apos;s all about reading the pool: who
        everyone else wants, who&apos;ll go cheap, and how much to hold back.
      </GroupModeHeader>

      <GroupModeSteps steps={steps} />

      <GroupModeWay action={<SealedVsCpusButton />}>
        Against seven CPU GMs, one at each level from Rookie to Legend: it plays out as soon as your list is in.
      </GroupModeWay>
      <GroupModeWay action={<FriendSetupLink mode="sealed-list" />}>
        Or invite friends (fill any empty seats with CPU GMs), or join the Online lobby from New game. Rated by where
        you finish, against the people and CPU GMs in it.
      </GroupModeWay>
    </main>
  );
}
