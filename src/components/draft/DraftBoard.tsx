"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import { sideCourts, wornCourt } from "@/domain/progression/cosmetics";
import { useEffect, useState, type ReactNode } from "react";
import BidInput from "./BidInput";
import CoinFlipAnimation from "./CoinFlipAnimation";
import DraftHistory from "./DraftHistory";
import Header from "./DraftBudgetBar";
import ChemistryOffNote from "./ChemistryOffNote";
import PlayerCard from "./PlayerCard";
import PlayerSilhouette from "@/components/ui/PlayerSilhouette";
import RosterSlot from "./RosterSlot";
import { useMyStyle } from "@/hooks/AchievementsContext";
import NominationPicker, { NominatedBy, NominationWaiting } from "./NominationPicker";
import RosterTabs from "./RosterTabs";
import { rosterTabStats } from "./rosterStats";
import { seatTag, type SeatTagExtras } from "@/domain/draft/seatTag";
import SeatCourt from "./SeatCourt";
import BenchGrid from "./BenchGrid";
import StealOfferPanel from "./StealOfferPanel";
import MulliganOfferPanel from "./MulliganOfferPanel";
import MulliganRedoNote from "./MulliganRedoNote";
import SnakePicker from "./SnakePicker";
import PickAuctionBoard from "./PickAuctionBoard";
import CutChoosePanel from "./CutChoosePanel";
import TagPicker from "./TagPicker";
import { tagging } from "@/domain/modes/franchiseTag";
import { oneManNote } from "./oneManNote";
import { gmImpactNote } from "./gmImpactNote";
import { designateStars } from "@/domain/modes/fullGm";
import { marketNote } from "./marketNote";
import { chemistryBonuses, teammatePairs } from "@/domain/draft/chemistry";
import { lockerRoomSeatAdjustments } from "@/domain/modes/lockerRoom";
import { canUserBid, downhillCap, openSlots, rulesOf, type DraftState } from "@/domain/draft/draft";
import { getDraftRules } from "@/domain/draft/draftRules";
import type { RosterEntry } from "@/domain/types";
import { expandPackageRoster } from "@/domain/modes/packageDeal";
import { liveTeamScore } from "@/domain/modes/liveScore";
import type { Player, Roster } from "@/domain/types";
import { useScrollIntoView } from "@/hooks/useScrollIntoView";
import GameNav from "@/components/play/GameNav";
import GameInfoButtons from "@/components/play/GameInfoButtons";
import { takenFrom } from "./PoolPlayersSheet";
import { draftModeId } from "@/domain/modes/modeRules";
import type { GameOrigin } from "@/hooks/gameOrigin";
import { jerseyNumber, ROSTER_SIZE } from "@/domain/types";
import { kitSeason } from "@/domain/players/jerseyEras";

interface DraftBoardProps {
  draft: DraftState;
  /** Shown under "Courtside GM" in the sticky budget header. */
  categoryName: React.ReactNode;
  onBid: (amount: number) => void;
  onPass: () => void;
  onPlace?: (slotIndex: number) => void;
  /** Mode-specific strip above the board (Gauntlet tiers, Deficit banner…). */
  top?: ReactNode;
  /** Replaces the player card while bidding (Mystery hides the player). */
  renderBiddingCard?: (player: Player) => ReactNode;
  /** Shown between the player card and the bid pad (Mystery's hint shop). */
  belowCard?: ReactNode;
  /** Replaces the bid pad while bidding (Falling Price's ticking price). */
  bidControls?: ReactNode;
  /** Under the bid pad, in every phase (Stock Market's board). */
  belowPad?: ReactNode;
  /** Who the other side is; "CPU" unless this is a head-to-head match. */
  opponent?: string;
  /** Nomination mode: you put a player up for bid. */
  onNominate?: (playerId: number) => void;
  /** Where the game came from, for the buttons under the bid pad; solo games read it from the URL. */
  origin?: GameOrigin;
  /** Steal: take (or let go) the player the other side just won. Mulligan: call (or not) your mulligan on him. */
  onSteal?: (take: boolean) => void;
  /** The catalog mode, for the Rules button, when the draft alone can't tell (a run's round, The Cut). */
  modeId?: string;
  /** The courts drawn behind each roster (premium cosmetics). Leave out for yours behind both rosters (the
   *  CPU plays on your court); a head-to-head page passes both (sideCourts). */
  courts?: { user?: string | null; opp?: string | null };
  /** What only the page knows for the seat tags (Rescue Job's signed players, Survivor's retiring star). */
  tagExtras?: SeatTagExtras;
}

function chemistryFor(roster: Roster, category: string) {
  const bonuses = chemistryBonuses(roster, category);
  const slots = new Set<number>();
  teammatePairs(roster, category).forEach((info) => {
    for (const s of info.slots) slots.add(s);
  });
  return { bonuses, slots };
}

/**
 * The draft screen: sticky budgets, your roster, the player up for bid with
 * the bid pad, and the CPU roster. The standard game and every alternative
 * mode render this, so they share one look, one set of pick animations
 * (bid reveal, coin flip, free transfers) and the same roster details
 * (position penalties, chemistry).
 */
export default function DraftBoard({
  draft,
  categoryName,
  onBid,
  onPass,
  onPlace,
  top,
  renderBiddingCard,
  belowCard,
  bidControls,
  belowPad,
  opponent = "CPU",
  onNominate,
  origin,
  onSteal,
  modeId,
  courts,
  tagExtras,
}: DraftBoardProps) {
  const rules = rulesOf(draft);
  const myStyle = useMyStyle();
  const { user: userCourt, opp: oppCourt } = sideCourts(courts, wornCourt(myStyle));
  // After a bid resolves, keep the result (and the slot prompt) on screen.
  const centerRef = useScrollIntoView<HTMLDivElement>(`${draft.phase}-${draft.history.length}`);

  // Case B (2-3 zero-penalty slots to choose from) offers only those slots.
  // Case C (no zero-penalty slot at all) offers every open slot, with each
  // one's penalty shown. Case A never reaches "placing" — it's auto-placed.
  const isPenaltyMode =
    draft.placementOptions !== null && draft.placementOptions.length === openSlots(draft.userRoster);

  // One roster at a time, on its court: yours, or the other side's.
  const [rosterTab, setRosterTab] = useState<"mine" | "opp">("mine");
  // A pick to place always brings your roster back into view.
  useEffect(() => {
    if (draft.phase === "placing") setRosterTab("mine");
  }, [draft.phase]);
  const oppRosterName = opponent === "CPU" ? "CPU Roster" : `${opponent}'s Roster`;
  const filled = (roster: DraftState["userRoster"]) => roster.filter(Boolean).length;

  // Package Deal drafts pairs, but you see players: your best five so far in
  // their positions, and the sixth who'd be cut.
  const pkg = draft.packages
    ? { user: expandPackageRoster(draft, draft.userRoster), cpu: expandPackageRoster(draft, draft.cpuRoster) }
    : null;
  const shownRules = pkg ? getDraftRules("standard") : rules;
  const userShown = pkg ? pkg.user.roster : draft.userRoster;
  const cpuShown = pkg ? pkg.cpu.roster : draft.cpuRoster;
  const userChem = chemistryFor(userShown, draft.category);
  const cpuChem = chemistryFor(cpuShown, draft.category);
  // Locker Room's bonuses, as lines on the players who earned them.
  const locker = draft.lockerRoom
    ? lockerRoomSeatAdjustments({ userRoster: userShown, cpuRoster: cpuShown, category: draft.category })
    : null;

  // "Player 7 of 10" while there's a player up.
  const drafted = filled(draft.userRoster) + filled(draft.cpuRoster);
  const cutter = draft.cut?.cutter;
  const progress =
    draft.tags && tagging(draft)
      ? "Tag a player"
      : draft.cut
        ? `${cutter === "user" ? "You cut" : `${opponent} cuts`}, ${cutter === "user" ? opponent : "you"} choose${cutter === "user" ? "s" : ""}`
        : draft.snake
          ? `Pick ${Math.min(drafted + 1, draft.snake.order.length)} of ${draft.snake.order.length}`
          : draft.pick && draft.phase !== "auto-awarding"
            ? `Pick ${Math.min(drafted + 1, draft.pool.length)} of ${draft.pool.length}`
            : draft.giveTake && draft.currentPlayer
              ? // Give and Take fills a spot on both rosters each round.
                `Pair ${Math.min(draft.history.length + 1, draft.pool.length)} of ${draft.pool.length}`
              : draft.currentPlayer && draft.phase !== "nominating"
                ? `${draft.packages ? "Pair" : "Player"} ${Math.min(drafted + 1, draft.pool.length)} of ${draft.pool.length}`
                : undefined;

  // Each side's roster slots: the first five as cards standing on the court, the rest (Full GM's bench) as cards on
  // the bench under it, four to a row.
  // Full GM: each seat's weight in the power (the Star ×2, Co-Stars ×1.5, the bench's slot weights) as it stands now.
  const gmStars =
    shownRules.id === "full-gm" ? { user: designateStars(userShown), cpu: designateStars(cpuShown) } : null;
  const userSlots = userShown.map((entry, i) => (
    <RosterSlot
      key={i}
      entry={entry}
      index={i}
      slotLabel={
        shownRules.slotNotes ? `${shownRules.slotLabels[i]} · ${shownRules.slotNotes[i]}` : shownRules.slotLabels[i]
      }
      slotPenalty={shownRules.penalty}
      placeable={draft.phase === "placing" && (draft.placementOptions?.includes(i) ?? false)}
      penalty={isPenaltyMode && draft.pendingEntry ? rules.penalty(draft.pendingEntry.player.positions, i) : undefined}
      chemistrySlots={userChem.slots}
      chemistryBonus={userChem.bonuses[i]}
      category={draft.category}
      onPlace={onPlace}
      noPrice={!!draft.snake || !!draft.cut}
      note={
        draft.oneManShow
          ? oneManNote(userShown, i)
          : draft.market
            ? marketNote(draft, "user", i)
            : gmStars && userShown[i]
              ? gmImpactNote(i, gmStars.user)
              : undefined
      }
      tag={seatTag(draft, "user", userShown, i, tagExtras)}
      look="card"
      fill={i >= ROSTER_SIZE}
      extraAdjustments={locker?.user[i]}
    />
  ));
  const cpuSlots = cpuShown.map((entry, i) => (
    <RosterSlot
      key={i}
      entry={entry}
      index={i}
      slotLabel={
        shownRules.slotNotes ? `${shownRules.slotLabels[i]} · ${shownRules.slotNotes[i]}` : shownRules.slotLabels[i]
      }
      slotPenalty={shownRules.penalty}
      chemistrySlots={cpuChem.slots}
      chemistryBonus={cpuChem.bonuses[i]}
      category={draft.category}
      noPrice={!!draft.snake || !!draft.cut}
      note={
        draft.oneManShow
          ? oneManNote(cpuShown, i)
          : draft.market
            ? marketNote(draft, "cpu", i)
            : gmStars && cpuShown[i]
              ? gmImpactNote(i, gmStars.cpu)
              : undefined
      }
      tag={seatTag(draft, "cpu", cpuShown, i, tagExtras)}
      look="card"
      fill={i >= ROSTER_SIZE}
      extraAdjustments={locker?.cpu[i]}
    />
  ));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1180px] flex-col">
      <Header
        progress={progress}
        userBudget={draft.userBudget}
        cpuBudget={draft.cpuBudget}
        categoryName={categoryName}
        opponent={opponent}
        // Snake Draft has no money: each side's picks so far instead.
        {...(draft.snake
          ? {
              userFigure: `${filled(draft.userRoster)}/${draft.userRoster.length}`,
              cpuFigure: `${filled(draft.cpuRoster)}/${draft.cpuRoster.length}`,
            }
          : draft.cut
            ? {
                // You Cut, I Choose has no money: each side's role instead.
                userFigure: cutter === "user" ? "Cutter" : "Chooser",
                cpuFigure: cutter === "cpu" ? "Cutter" : "Chooser",
              }
            : {})}
      />

      <div className="flex flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-6">
        <GameInfoButtons
          mode={modeId ?? draftModeId(draft)}
          poolId={draft.category}
          taken={takenFrom([
            { name: "You", mine: true, roster: pkg ? [...pkg.user.roster, pkg.user.cut] : draft.userRoster },
            { name: opponent, mine: false, roster: pkg ? [...pkg.cpu.roster, pkg.cpu.cut] : draft.cpuRoster },
          ])}
          className="-mb-3"
        />
        {top}
        <ChemistryOffNote category={draft.category} />

        {/* One roster at a time, switched with tabs, on a court wide enough for each starter to stand at his
            spot as a card; the player up for bid and the bid pad beside it (above it on a phone). */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <div className="order-2 flex min-w-0 flex-col gap-3 md:order-1">
            {/* The shown roster's name, for screen readers (the tab says it on screen). */}
            <h2 className="sr-only">{rosterTab === "mine" ? "Your roster" : oppRosterName}</h2>
            <RosterTabs
              always
              value={rosterTab}
              onChange={setRosterTab}
              tabs={[
                {
                  id: "mine",
                  label: "Your Roster",
                  stats: rosterTabStats({
                    money: draft.userBudget,
                    figure: draft.snake
                      ? null
                      : draft.cut
                        ? [cutter === "user" ? "Cutter" : "Chooser", "Role"]
                        : undefined,
                    filled: pkg ? filled(draft.userRoster) * 2 : filled(draft.userRoster),
                    spots: pkg ? 6 : draft.userRoster.length,
                    power: liveTeamScore(draft, "user"),
                    mine: true,
                  }),
                  activeClass: "bg-brand-500/15 text-brand-400",
                },
                {
                  id: "opp",
                  label: oppRosterName,
                  stats: rosterTabStats({
                    money: draft.cpuBudget,
                    figure: draft.snake
                      ? null
                      : draft.cut
                        ? [cutter === "cpu" ? "Cutter" : "Chooser", "Role"]
                        : undefined,
                    filled: pkg ? filled(draft.cpuRoster) * 2 : filled(draft.cpuRoster),
                    spots: pkg ? 6 : draft.cpuRoster.length,
                    power: liveTeamScore(draft, "cpu"),
                    mine: false,
                  }),
                  activeClass: "bg-neutral-800 text-neutral-200",
                },
              ]}
            />
            {rosterTab === "mine" ? (
              <SeatCourt
                court={userCourt}
                labels={shownRules.slotLabels.slice(0, Math.min(ROSTER_SIZE, userShown.length))}
                seats={userSlots.slice(0, ROSTER_SIZE)}
                bench={
                  userSlots.length > ROSTER_SIZE ? <BenchGrid>{userSlots.slice(ROSTER_SIZE)}</BenchGrid> : undefined
                }
                below={pkg && <CutSlot entry={pkg.user.cut} category={draft.category} />}
              />
            ) : (
              <SeatCourt
                court={oppCourt}
                labels={shownRules.slotLabels.slice(0, Math.min(ROSTER_SIZE, cpuShown.length))}
                seats={cpuSlots.slice(0, ROSTER_SIZE)}
                bench={cpuSlots.length > ROSTER_SIZE ? <BenchGrid>{cpuSlots.slice(ROSTER_SIZE)}</BenchGrid> : undefined}
                below={pkg && <CutSlot entry={pkg.cpu.cut} category={draft.category} />}
              />
            )}
          </div>

          <div ref={centerRef} className="order-1 flex min-w-0 flex-col items-center gap-4 md:order-2">
            {draft.tags && tagging(draft) && draft.phase === "nominating" ? (
              <TagPicker draft={draft} opponent={opponent} onTag={onNominate} />
            ) : draft.cut && draft.phase === "nominating" ? (
              <CutChoosePanel
                draft={draft}
                opponent={opponent}
                onCut={
                  onNominate
                    ? (ids) => ids.filter((id) => !draft.cut!.teamA.includes(id)).forEach((id) => onNominate(id))
                    : undefined
                }
                onChoose={onNominate}
              />
            ) : draft.pick && (draft.phase === "bidding" || draft.phase === "nominating") ? (
              <PickAuctionBoard
                draft={draft}
                onPick={onNominate}
                opponent={opponent}
                controls={
                  bidControls ?? (
                    <BidInput
                      key={`pick-${draft.history.length}`}
                      budget={draft.userBudget}
                      opponentBudget={draft.cpuBudget}
                      disabled={!canUserBid(draft)}
                      disabledReason="You're out of money: you bid $0 on the rest, and the edge decides ties."
                      onSubmit={onBid}
                      onPass={onPass}
                      timed={false}
                    />
                  )
                }
              />
            ) : draft.snake && draft.phase === "nominating" ? (
              <SnakePicker draft={draft} onPick={onNominate} opponent={opponent} />
            ) : draft.phase === "nominating" && draft.nomination ? (
              draft.nomination.next === "user" && onNominate ? (
                <NominationPicker draft={draft} onPick={onNominate} />
              ) : (
                <NominationWaiting opponent={opponent} />
              )
            ) : draft.phase === "auto-awarding" && draft.autoAward ? (
              <FreeAwardPanel autoAward={draft.autoAward} opponent={opponent} />
            ) : draft.phase === "revealing" && draft.reveal ? (
              <RevealPanel reveal={draft.reveal} opponent={opponent} />
            ) : draft.phase === "stealing" && draft.reveal ? (
              <>
                <RevealPanel reveal={draft.reveal} opponent={opponent} compact />
                {draft.mulligan?.offer ? (
                  <MulliganOfferPanel draft={draft} opponent={opponent} onDecide={onSteal} />
                ) : (
                  <StealOfferPanel draft={draft} opponent={opponent} onDecide={onSteal} />
                )}
              </>
            ) : draft.phase === "placing" && draft.reveal ? (
              // Keep the bids in view while you pick a slot, compact so the
              // roster sits right underneath on a phone.
              <RevealPanel reveal={draft.reveal} opponent={opponent} compact />
            ) : draft.currentPlayer ? (
              <>
                {draft.phase === "bidding" && <NominatedBy draft={draft} opponent={opponent} />}
                <MulliganRedoNote draft={draft} opponent={opponent} />
                {draft.phase === "bidding" && renderBiddingCard ? (
                  renderBiddingCard(draft.currentPlayer)
                ) : (
                  <PlayerCard player={draft.currentPlayer} showRating size={draft.phase === "bidding" ? "md" : "lg"} />
                )}
              </>
            ) : null}

            {draft.phase === "bidding" && belowCard}

            {draft.phase === "bidding" && !draft.pick && bidControls}

            {draft.phase === "bidding" && !bidControls && !draft.pick && (
              <BidInput
                key={draft.currentPlayer?.id}
                budget={draft.downhill ? Math.min(draft.userBudget, downhillCap(draft, "user")) : draft.userBudget}
                opponentBudget={draft.cpuBudget}
                disabled={!canUserBid(draft)}
                disabledReason="You're out of budget — you'll automatically bid $0 on the rest (still winning any that go uncontested)."
                onSubmit={onBid}
                onPass={onPass}
                timed={false}
              />
            )}

            {draft.phase === "placing" && draft.pendingEntry && draft.placementOptions && (
              <div className="flex w-full flex-col items-center gap-3">
                <p className="animate-pop rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-2 text-center text-sm font-semibold text-brand-300">
                  {isPenaltyMode
                    ? `You won ${draft.pendingEntry.player.name}! No open slot is a natural fit — pick one (penalty shown, press 1-5).`
                    : `You won ${draft.pendingEntry.player.name}! Choose a roster slot (press 1-5).`}
                </p>
              </div>
            )}

            {belowPad}

            <GameNav origin={origin} />
          </div>
        </div>

        {/* Every pick so far, latest first: who went where and for what, including passes and re-queues. */}
        {draft.history.length > 0 && !draft.snake && !draft.cut && (
          <DraftHistory history={draft.history} opponent={opponent} defaultOpen newestFirst packages={draft.packages} />
        )}
      </div>
    </main>
  );
}

// Shown while the remaining pool is handed to whichever side still has
// roster room, one player at a time.
export function FreeAwardPanel({
  autoAward,
  opponent = "CPU",
}: {
  autoAward: NonNullable<DraftState["autoAward"]>;
  opponent?: string;
}) {
  const { player, side } = autoAward;
  const youReceive = side === "user";

  return (
    <div className="flex w-full flex-col items-center gap-3">
      {/* Keyed so the card animation replays for each new player. */}
      <PlayerCard key={player.id} player={player} showRating size="md" className="animate-pop" />
      <p
        className={`animate-pop rounded-xl border px-4 py-2 text-center text-sm font-semibold ${
          youReceive
            ? "border-brand-500/40 bg-brand-500/10 text-brand-300"
            : "border-neutral-700 bg-neutral-900 text-neutral-400"
        }`}
      >
        {youReceive ? `You receive ${player.name} for free!` : `${opponent} receives ${player.name} for free!`}
      </p>
      <p className="text-xs text-neutral-600">
        {youReceive ? `The ${opponent}'s roster is full` : "Your roster is full"} &mdash; the rest of the pool is being
        assigned.
      </p>
    </div>
  );
}

export function RevealPanel({
  reveal,
  compact = false,
  opponent = "CPU",
}: {
  reveal: NonNullable<DraftState["reveal"]>;
  compact?: boolean;
  opponent?: string;
}) {
  const winnerText =
    reveal.winner === "user"
      ? "You win the bid!"
      : reveal.winner === "cpu"
        ? `${opponent} wins the bid.`
        : reveal.userPassed && reveal.cpuPassed
          ? "Both passed — back in the pool."
          : "Tied — back in the pool.";

  return (
    <div
      className={`flex w-full flex-col items-center rounded-2xl border border-neutral-800 bg-neutral-900 text-center ${
        compact ? "gap-1.5 p-3" : "animate-pop gap-3 p-6"
      }`}
    >
      <div className="flex items-center gap-2.5">
        <PlayerSilhouette
          teams={reveal.player.teams}
          season={kitSeason(reveal.player)}
          number={jerseyNumber(reveal.player)}
          name={reveal.player.name}
          className="h-10 w-10"
        />
        <p className="text-sm text-neutral-400">{reveal.player.name}</p>
      </div>
      <div className="flex items-center gap-6">
        <div>
          <p className="text-xs text-neutral-500">You</p>
          <p className="font-money text-2xl font-bold text-white">
            {reveal.userPassed ? "Pass" : `$${reveal.userBid}`}
          </p>
        </div>
        <span className="text-neutral-600">vs</span>
        <div>
          <p className="max-w-[6rem] truncate text-xs text-neutral-500">{opponent}</p>
          <p className="font-money text-2xl font-bold text-white">{reveal.cpuPassed ? "Pass" : `$${reveal.cpuBid}`}</p>
        </div>
      </div>

      {compact ? (
        <p className={`text-sm font-bold ${reveal.winner === "user" ? "text-brand-400" : "text-red-400"}`}>
          {winnerText}
          {reveal.coinFlip ? " (coin flip)" : ""}
        </p>
      ) : reveal.coinFlip && reveal.winner ? (
        <>
          <CoinFlipAnimation winner={reveal.winner} />
          {reveal.given && <GivenLine reveal={reveal} opponent={opponent} />}
        </>
      ) : (
        <>
          {reveal.tie && <p className="text-xs text-brand-400">No decision — back of the queue.</p>}
          {reveal.winner && reveal.amountPaid !== (reveal.winner === "user" ? reveal.userBid : reveal.cpuBid) ? (
            <p className="text-xs font-semibold text-amber-300">
              {reveal.winner === "user" ? "You pay" : `${opponent} pays`} ${reveal.amountPaid}
              {(reveal.winner === "user" ? reveal.cpuPassed : reveal.userPassed)
                ? ": nobody else bid"
                : ": the runner-up\u2019s bid"}
            </p>
          ) : null}
          {reveal.lostBid ? (
            <p className="text-xs font-semibold text-amber-300">
              <Icon name="money_off" /> {reveal.winner === "user" ? `${opponent} still pays` : "You still pay"} $
              {reveal.lostBid} (Sunk Cost)
            </p>
          ) : null}
          <p
            className={`text-lg font-bold ${
              reveal.winner === "user"
                ? "text-brand-400"
                : reveal.winner === "cpu"
                  ? "text-red-400"
                  : "text-neutral-400"
            }`}
          >
            {winnerText}
          </p>
          {reveal.given && <GivenLine reveal={reveal} opponent={opponent} />}
        </>
      )}
      {compact && reveal.given && <GivenLine reveal={reveal} opponent={opponent} />}
    </div>
  );
}

/** Give and Take: who got which player of the pair, and how a tie was decided. */
function GivenLine({ reveal, opponent }: { reveal: NonNullable<DraftState["reveal"]>; opponent: string }) {
  if (!reveal.given || !reveal.winner) return null;
  const mine = reveal.winner === "user";
  const yours = mine ? reveal.given.better : reveal.given.worse;
  const theirs = mine ? reveal.given.worse : reveal.given.better;
  return (
    <div className="flex flex-col gap-0.5 text-sm">
      <p className="text-neutral-200">
        You get <span className="font-bold text-white">{yours.name}</span> ({yours.rating})
      </p>
      <p className="text-neutral-400">
        {opponent} gets <span className="font-semibold text-neutral-200">{theirs.name}</span> ({theirs.rating})
      </p>
      {reveal.moneyTie && (
        <p className="text-xs font-semibold text-amber-300">
          Equal bids: {mine ? "you" : opponent} had more money left
        </p>
      )}
    </div>
  );
}

/** Package Deal's sixth spot: whoever would sit out if the draft ended now. */
function CutSlot({ entry, category }: { entry: RosterEntry | null; category: string }) {
  if (entry) {
    return (
      <div className="opacity-55">
        <RosterSlot entry={entry} index={5} slotLabel="Cut · sits out" slotPenalty={() => 0} category={category} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <Eyebrow as="span" size="sm" className="pl-1 text-neutral-400">
        Cut · sits out
      </Eyebrow>
      <div className="rounded-xl border border-dashed border-neutral-800 px-4 py-3 text-sm text-neutral-600">
        The weakest fit of six
      </div>
    </div>
  );
}
