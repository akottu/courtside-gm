"use client";

import { useProfileSummary } from "@/hooks/usePublicProfile";
import { wornCourt } from "@/domain/progression/cosmetics";
import { trackShare } from "@/data/track";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon, { IconText } from "@/components/ui/Icon";
import { useEffect, useRef, useState } from "react";
import BackButton, { backTargetOf } from "@/components/play/BackButton";
import GameNav from "@/components/play/GameNav";
import RatingLine from "@/components/results/RatingLine";
import BotWait from "@/components/play/BotWait";
import { FullGmDraftPanel, FullGmFrontOffice } from "@/components/draft/FullGmPanels";
import NominationPicker, { NominatedBy, NominationWaiting } from "@/components/draft/NominationPicker";
import { isBot } from "@/domain/pvp/bots";
import { ROSTER_SIZE } from "@/domain/types";
import { XFactorProvider } from "@/components/ui/TraitChip";
import { useRouter } from "next/navigation";
import BidInput from "@/components/draft/BidInput";
import ChatPanel from "@/components/social/ChatPanel";
import ResignFlag from "@/components/play/ResignFlag";
import CopyScoreBlock from "@/components/results/CopyScoreBlock";
import DraftHistory from "@/components/draft/DraftHistory";
import Header from "@/components/draft/DraftBudgetBar";
import GameInfoButtons from "@/components/play/GameInfoButtons";
import { takenFrom } from "@/components/draft/PoolPlayersSheet";
import ChemistryOffNote from "@/components/draft/ChemistryOffNote";
import FallingMatchClock from "@/components/draft/FallingMatchClock";
import UpNext from "@/components/draft/UpNext";
import LockerRoomPanel from "@/components/draft/LockerRoomPanel";
import GiveTakePairCard from "@/components/draft/GiveTakePairCard";
import GiveTakeBoard from "@/components/draft/GiveTakeBoard";
import { giveTakePairOf } from "@/domain/modes/giveAndTake";
import LuxuryTaxMeter from "@/components/draft/LuxuryTaxMeter";
import SnakePicker from "@/components/draft/SnakePicker";
import PickAuctionBoard from "@/components/draft/PickAuctionBoard";
import CutChoosePanel from "@/components/draft/CutChoosePanel";
import TagPicker from "@/components/draft/TagPicker";
import TagStatus from "@/components/draft/TagStatus";
import { tagging } from "@/domain/modes/franchiseTag";
import { oneManNote } from "@/components/draft/oneManNote";
import { marketNote } from "@/components/draft/marketNote";
import MarketQuote from "@/components/draft/MarketQuote";
import MarketMoves from "@/components/draft/MarketMoves";
import MarketTicker from "@/components/draft/MarketTicker";
import StealStatus from "@/components/draft/StealStatus";
import MulliganStatus from "@/components/draft/MulliganStatus";
import MulliganOfferPanel from "@/components/draft/MulliganOfferPanel";
import MulliganRedoNote from "@/components/draft/MulliganRedoNote";
import StealOfferPanel from "@/components/draft/StealOfferPanel";
import BiddingWarPanel from "@/components/draft/BiddingWarPanel";
import { WAR_LIVE_SECONDS } from "@/domain/modes/biddingWar";
import RosterTabs from "@/components/draft/RosterTabs";
import { rosterTabStats } from "@/components/draft/rosterStats";
import { liveTeamScore } from "@/domain/modes/liveScore";
import InviteByName from "@/components/social/InviteByName";
import PlayerCard from "@/components/draft/PlayerCard";
import RosterSlot from "@/components/draft/RosterSlot";
import SeatCourt from "@/components/draft/SeatCourt";
import { chemistryBonuses, teammatePairs } from "@/domain/draft/chemistry";
import LiveClock from "@/components/play/LiveClock";
import SealedListForm from "@/components/draft/SealedListForm";
import SiteHeader from "@/components/site/SiteHeader";
import { useAuth } from "@/hooks/AuthContext";
import { useMyStyle } from "@/hooks/AchievementsContext";
import { useGmStyle } from "@/hooks/useGmStyle";
import { downhillCap, openSlots, rulesOf, type HistoryEntry } from "@/domain/draft/draft";
import ModeRuleNote from "@/components/draft/ModeRuleNote";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { gameMode, modeStrength, seriesTitle } from "@/domain/modes/modes";
import { expandPackageRoster } from "@/domain/modes/packageDeal";
import { matchAction, useMatch, useMatchHints } from "@/hooks/matchClient";
import MysteryCard, { HintShop } from "@/components/draft/MysteryCard";
import { hintsBought, type RevealedHints } from "@/domain/modes/mystery";
import { generateSeriesNarrative } from "@/domain/recap/narrative";
import {
  canCallOff,
  canCallTime,
  canClaimForfeit,
  shotClockOf,
  matchMode,
  missesToTakeover,
  personalizeRecap,
  sideOf,
  viewFor,
  type MatchRow,
} from "@/domain/pvp/pvp";
import { sealedPoolOf } from "@/domain/pvp/pvp";
import { categoryName } from "@/domain/simulation/stats";
import { usePresence } from "@/hooks/usePresence";
import { useScrollIntoView } from "@/hooks/useScrollIntoView";
import { useTabTitle } from "@/hooks/useTabTitle";
import { saveLastSetup } from "@/data/lastSetup";
import { announcePlayed } from "@/hooks/AchievementsContext";
import ShareButton, { lineupIds } from "@/components/results/ShareButton";
import { FRIEND_HREF, ONLINE_HREF } from "@/domain/modes/catalog";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col items-center justify-center gap-5 px-4 py-10 text-center sm:px-6">
        {children}
      </main>
    </>
  );
}

const primaryBtn =
  "inline-flex min-h-14 items-center justify-center rounded-[14px] bg-brand-500 px-6 text-lg font-extrabold text-neutral-950 transition hover:bg-brand-400 active:scale-[0.98] disabled:opacity-50";
const secondaryBtn =
  "inline-flex min-h-14 items-center justify-center rounded-[14px] border border-neutral-700 px-5 font-semibold text-neutral-200 transition hover:border-neutral-500 disabled:opacity-50";

function lastResolved(history: HistoryEntry[]): HistoryEntry | null {
  for (let i = history.length - 1; i >= 0; i--) if (!history[i].autoAwarded) return history[i];
  return null;
}

export default function MatchPage({ params }: { params: { id: string } }) {
  const { user, displayName } = useAuth();
  const { match } = useMatch(params.id, user?.id ?? null);
  // Chat is fixed-positioned and rendered for all match states once loaded
  const showChat = Boolean(match && user);
  return (
    <>
      <MatchPageInner params={params} />
      {showChat && (
        <ChatPanel
          matchId={params.id}
          userId={user!.id}
          displayName={displayName}
          isPublic={match!.visibility === "public"}
        />
      )}
    </>
  );
}

/** "Full GM vs gabeh", "Full GM · waiting for an opponent", "Full GM vs gabeh · won 4-2". */
function matchTabTitle(match: MatchRow | null, userId: string | null): string | null {
  if (!match || !userId) return null;
  const host = match.host_id === userId;
  if (!host && match.guest_id !== userId) return null; // someone invited: keep the invite title
  const mode = gameMode(matchMode(match)).name;
  const opp = host ? match.guest_name : match.host_name;
  if (match.status === "waiting") return `${mode} · waiting for an opponent`;
  if (match.status === "cancelled") return `${mode} · cancelled`;
  const vs = `${mode} vs ${opp ?? "opponent"}`;
  if (match.status === "done" && match.series) {
    const mine = host ? match.series.userWins : match.series.cpuWins;
    const theirs = host ? match.series.cpuWins : match.series.userWins;
    return `${vs} · ${mine > theirs ? "won" : "lost"} ${mine}-${theirs}`;
  }
  return vs;
}

function MatchPageInner({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { enabled, loading: authLoading, user, signInWithGoogle } = useAuth();
  const { match, myBid, loading, error, refresh } = useMatch(params.id, user?.id ?? null);
  // The opponent's court goes behind their roster; mine comes from my own look.
  const myStyle = useMyStyle();
  const oppStyle = useGmStyle(match && user ? (match.host_id === user.id ? match.guest_id : match.host_id) : null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [rosterTab, setRosterTab] = useState<"mine" | "opp">("mine");
  // Nomination: the player you've picked to put up, before you send it with your bid.
  const [nominee, setNominee] = useState<{ turn: number; id: number } | null>(null);
  // Who has this match open: shown in live games so you know they're there.
  const here = usePresence(params.id, user?.id ?? null);
  // Mystery: what your own hints revealed about the hidden player up for bid.
  const mystery = match?.mode === "mystery";
  const hints = useMatchHints(
    mystery ? params.id : null,
    user?.id ?? null,
    match?.turn ?? null,
    match?.version ?? null,
  );
  // The tab says what you're playing; the shared title stays for link previews and invitees.
  useTabTitle(matchTabTitle(match, user?.id ?? null));
  // A finished match becomes the home page's Play again: a CPU game in the same mode and pool.
  useEffect(() => {
    if (match?.status === "done" && user && (match.host_id === user.id || match.guest_id === user.id)) {
      saveLastSetup({ mode: matchMode(match), category: match.category, difficulty: "starter" });
    }
  }, [match, user]);
  // After a round resolves, keep the result and any slot prompt on screen.
  const centerRef = useScrollIntoView<HTMLDivElement>(
    match?.state ? `${match.turn}-${match.state.phase}-${match.state.history.length}` : null,
  );

  async function act(body: Parameters<typeof matchAction>[0], after?: (data: Record<string, unknown>) => void) {
    setBusy(true);
    setActionError(null);
    const result = await matchAction(body);
    setBusy(false);
    if (!result.ok) setActionError(result.error);
    else after?.(result.data);
    void refresh();
  }

  if (!enabled)
    return (
      <Shell>
        <p className="text-neutral-400">Head-to-head needs accounts, which aren&rsquo;t set up here.</p>
      </Shell>
    );
  if (authLoading)
    return (
      <Shell>
        <p className="text-neutral-500">Checking your account&hellip;</p>
      </Shell>
    );
  if (!user) {
    return (
      <Shell>
        <h1 className="text-2xl font-title font-extrabold text-white">You&rsquo;ve been challenged</h1>
        <p className="text-sm text-neutral-400">Sign in to see the match and join the draft.</p>
        <button onClick={() => void signInWithGoogle()} className={primaryBtn}>
          Sign in with Google
        </button>
      </Shell>
    );
  }
  if (loading && !match)
    return (
      <Shell>
        <p className="text-neutral-500">Loading the match&hellip;</p>
      </Shell>
    );
  if (!match) {
    return (
      <Shell>
        <h1 className="text-2xl font-title font-extrabold text-white">Match not found</h1>
        <p className="text-sm text-neutral-400">
          {error && error !== "not_found" ? error : "It may have been cancelled, or it's between two other players."}
        </p>
        <BackButton to="home" />
      </Shell>
    );
  }

  const cat = `${gameMode(matchMode(match)).name} · ${categoryName(match.category)}`;
  const isHost = match.host_id === user.id;
  const errorLine = actionError && <p className="text-sm text-red-400">{actionError}</p>;

  if (match.status === "cancelled") {
    return (
      <Shell>
        <h1 className="text-2xl font-title font-extrabold text-white">Match cancelled</h1>
        <BackButton to={backTargetOf(match)} />
      </Shell>
    );
  }

  if (match.status === "waiting") {
    if (isHost) {
      const link = typeof window !== "undefined" ? window.location.href : "";
      return (
        <Shell>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">Head-to-head &middot; {cat}</p>
          <h1 className="text-[28px] font-title font-extrabold tracking-tight text-white">Waiting for an opponent</h1>
          <BotWait match={match} />
          {match.invitee_id && <ChallengeSent inviteeId={match.invitee_id} />}
          <p className="text-sm text-neutral-400">
            {match.format === "live"
              ? `Live match: stay on this page. The draft starts the moment they join, with a ${shotClockOf(match)}-second clock on every player.`
              : match.visibility === "public"
                ? "Your game is listed in Online for anyone to join. You can also send the link."
                : "Send this link to a friend. The draft starts as soon as they join."}
          </p>
          <InviteByName matchLink={link} />
          <p className="text-xs text-neutral-500">
            or join code{" "}
            <span className="font-num text-base font-bold tracking-widest text-brand-400">{match.code}</span>
          </p>
          <div className="grid w-full grid-cols-[2fr_1fr] gap-2">
            <button
              className={primaryBtn}
              onClick={() => {
                trackShare("invite");
                void navigator.clipboard?.writeText(link).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                });
              }}
            >
              {copied ? "Copied!" : "Copy invite link"}
            </button>
            <button className={secondaryBtn} disabled={busy} onClick={() => void act({ op: "cancel", id: match.id })}>
              Cancel
            </button>
          </div>
          <BackButton to={backTargetOf(match)} />
          {errorLine}
        </Shell>
      );
    }
    return (
      <Shell>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">Head-to-head &middot; {cat}</p>
        <h1 className="text-[28px] font-title font-extrabold tracking-tight text-white">
          {match.visibility === "public" ? `${match.host_name}'s open game` : `${match.host_name} challenged you`}
        </h1>
        <p className="text-sm text-neutral-400">
          {match.format === "sealed"
            ? "Sealed list: you each bid on the whole pool in one turn, and the draft plays out once both lists are in."
            : match.format === "live"
              ? `Live: you're both on now, bidding one player at a time with a ${shotClockOf(match)}-second clock. Run out of time and you pass.`
              : "Round by round: bid on one player at a time, with a day per bid. The board updates live when you're both on."}
        </p>
        <button className={primaryBtn} disabled={busy} onClick={() => void act({ op: "join", id: match.id })}>
          {busy ? "Joining…" : match.format === "live" ? "Join the live draft" : "Join the draft"}
        </button>
        {/* Challenged by name: they can turn it down (the challenger is told). */}
        {match.invitee_id === user.id && (
          <button className={secondaryBtn} disabled={busy} onClick={() => void act({ op: "decline", id: match.id })}>
            Decline
          </button>
        )}
        {errorLine}
      </Shell>
    );
  }

  const view = viewFor(match, user.id);
  if (!view.side || !view.state) {
    return (
      <Shell>
        <h1 className="text-2xl font-title font-extrabold text-white">This match is between other players</h1>
        <BackButton to={backTargetOf(match)} />
      </Shell>
    );
  }
  const s = view.state;
  const opp = view.opponentName;

  if (match.status === "done" || match.status === "forfeit") {
    return (
      <XFactorProvider value={match.state?.xfactor}>
        <FinishedMatch
          match={match}
          userId={user.id}
          onRematch={() =>
            void act(
              {
                op: "create",
                category: match.category,
                format: match.format,
                // A match from when X-Factor was a setting rematches as the X-Factor mode.
                mode: match.xfactor ? "xfactor" : matchMode(match),
                shotClock: match.shot_clock ?? undefined,
                ...(match.xfactor ? { visibility: "private" } : {}),
              },
              (d) => router.push(`/match/${d.id}`),
            )
          }
          busy={busy}
          errorLine={errorLine}
        />
      </XFactorProvider>
    );
  }

  if (match.format === "sealed") {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-xl flex-col gap-4 px-4 py-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-brand-400">Sealed list &middot; {cat}</p>
            <h1 className="mt-1 text-2xl font-title font-extrabold text-white">You vs {opp}</h1>
            <p className="mt-1 text-xs text-neutral-500">
              <IconText
                text={view.opponentBidIn ? `✓ ${opp} has locked in their list` : `${opp} hasn't submitted yet`}
              />
            </p>
          </div>
          <GameInfoButtons mode={matchMode(match)} poolId={s.category} />
          <AsyncClock match={match} userId={user.id} label="Lists due in" onTimeout={refresh} />
          <SeatNotice match={match} userId={user.id} opp={opp} />
          <SealedListForm
            key={match.turn}
            pool={sealedPoolOf(s)}
            opponent={opp}
            busy={busy}
            submitted={view.myBidIn ? (myBid?.list ?? []) : null}
            onSubmit={(list) => void act({ op: "list", id: match.id, bids: list })}
            budget={s.userBudget}
            rosterSize={rulesOf(s).rosterSize}
            secondPrice={Boolean(s.secondPrice)}
          />
          {errorLine}
          {canClaimForfeit(match, user.id) && (
            <button
              className="text-xs font-semibold text-neutral-500 underline underline-offset-2 hover:text-brand-400"
              disabled={busy}
              onClick={() => void act({ op: "forfeit", id: match.id })}
            >
              {opp} hasn&rsquo;t submitted in 3 days &mdash; claim the win
            </button>
          )}
          <GameNav origin={backTargetOf(match)} />
          <MatchExits match={match} userId={user.id} opp={opp} busy={busy} act={act} />
        </main>
      </>
    );
  }

  if (match.format === "live" && !(match.host_ready && match.guest_ready)) {
    const oppHere = here.size > 1;
    return (
      <Shell>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-neutral-400">Live &middot; {cat}</p>
        <h1 className="text-[28px] font-title font-extrabold tracking-tight text-white">
          {oppHere ? `${opp} is here` : `You vs ${opp}`}
        </h1>
        <p className="text-sm text-neutral-400">
          The {shotClockOf(match)}-second shot clock starts once you&rsquo;re both ready. Stay on this page.
        </p>
        <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2.5">
          {[
            { who: "You", ready: view.myReady, present: true },
            { who: opp, ready: view.opponentReady, present: oppHere },
          ].map((p, i) => (
            <div
              key={p.who}
              className={`flex flex-col items-center gap-1.5 rounded-[18px] border px-2.5 py-4 ${p.ready ? "border-emerald-900 bg-[#0b1a10]" : i === 0 ? "border-brand-700 bg-brand-tint" : "border-neutral-800 bg-surface"}`}
              style={{ order: i === 0 ? 0 : 2 }}
            >
              <span className="max-w-full truncate text-[15px] font-bold text-white">{p.who}</span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold ${p.ready ? "text-emerald-300" : p.present ? "text-neutral-400" : "text-neutral-500"}`}
              >
                <IconText text={p.ready ? "✓ Ready" : p.present ? "Not ready" : "Not on the page"} />
              </span>
            </div>
          ))}
          <span className="text-[13px] font-extrabold text-neutral-500" style={{ order: 1 }}>
            VS
          </span>
        </div>
        <div className="flex w-full flex-col gap-2">
          <div className="grid w-full grid-cols-[1fr_2fr] gap-2">
            <button
              className={secondaryBtn}
              disabled={busy}
              onClick={() =>
                void act({ op: "leave", id: match.id }, () =>
                  router.push(backTargetOf(match) === "online" ? ONLINE_HREF : FRIEND_HREF),
                )
              }
            >
              Leave
            </button>
            {view.myReady ? (
              <p className={`${primaryBtn} pointer-events-none opacity-60`}>Waiting for {opp}&hellip;</p>
            ) : (
              <button className={primaryBtn} disabled={busy} onClick={() => void act({ op: "ready", id: match.id })}>
                I&rsquo;m ready
              </button>
            )}
          </div>
          <p className="text-xs text-neutral-400">Leaving now has no rating penalty.</p>
        </div>
        {errorLine}
        <BackButton to={backTargetOf(match)} />
      </Shell>
    );
  }

  const myPlacement = s.phase === "placing" && s.pendingSide === "user" && s.pendingEntry && s.placementOptions;
  const penaltyMode = myPlacement && s.placementOptions!.length === openSlots(s.userRoster);
  // The mode's roster rules: slot names (and Full GM's weights), penalties.
  const rules = rulesOf(s);
  // Falling Price: a live Dutch auction, grabbed on the server's clock (src/domain/modes/fallingPrice).
  const falling = matchMode(match) === "falling-price";
  const slotLabelOf = (i: number) =>
    rules.slotNotes ? `${rules.slotLabels[i]} · ${rules.slotNotes[i]}` : rules.slotLabels[i];
  const last = lastResolved(s.history);
  const filledCount = (roster: typeof s.userRoster) => roster.filter(Boolean).length;
  // Downhill: no bid above the last one you won with.
  const bidCap = s.downhill ? Math.min(s.userBudget, downhillCap(s, "user")) : s.userBudget;

  // Each side's chemistry, shown on its cards (+N and the green outline) as on every solo draft board. It's in
  // both teams' power either way.
  const chemistryFor = (roster: typeof s.userRoster) => {
    const slots = new Set<number>();
    teammatePairs(roster, s.category).forEach((info) => info.slots.forEach((slot) => slots.add(slot)));
    return { bonuses: chemistryBonuses(roster, s.category), slots };
  };
  const myChem = chemistryFor(s.userRoster);
  const oppChem = chemistryFor(s.cpuRoster);

  // Each side's roster slots: the first five as cards standing on the court, the rest (Full GM's bench) rows under it.
  const mySlots = s.userRoster.map((entry, i) => (
    <RosterSlot
      key={i}
      entry={entry}
      index={i}
      slotLabel={slotLabelOf(i)}
      slotPenalty={rules.penalty}
      placeable={Boolean(myPlacement) && (s.placementOptions?.includes(i) ?? false) && !busy}
      penalty={penaltyMode && s.pendingEntry ? rules.penalty(s.pendingEntry.player.positions, i) : undefined}
      onPlace={(slot) => void act({ op: "place", id: match.id, slot })}
      chemistrySlots={myChem.slots}
      chemistryBonus={myChem.bonuses[i]}
      category={s.category}
      noPrice={!!s.snake || !!s.cut}
      note={s.oneManShow ? oneManNote(s.userRoster, i) : s.market ? marketNote(s, "user", i) : undefined}
      look={i < ROSTER_SIZE ? "card" : "row"}
    />
  ));
  const oppSlots = s.cpuRoster.map((entry, i) => (
    <RosterSlot
      key={i}
      entry={entry}
      index={i}
      slotLabel={slotLabelOf(i)}
      slotPenalty={rules.penalty}
      chemistrySlots={oppChem.slots}
      chemistryBonus={oppChem.bonuses[i]}
      category={s.category}
      noPrice={!!s.snake || !!s.cut}
      note={s.oneManShow ? oneManNote(s.cpuRoster, i) : s.market ? marketNote(s, "cpu", i) : undefined}
      look={i < ROSTER_SIZE ? "card" : "row"}
    />
  ));

  return (
    <XFactorProvider value={match.state?.xfactor}>
      <main className="mx-auto flex min-h-screen w-full max-w-[1180px] flex-col">
        <Header
          userBudget={s.userBudget}
          cpuBudget={s.cpuBudget}
          categoryName={`vs ${opp} · ${cat}${match.format === "live" ? " · Live" : ""}`}
          opponent={opp}
          // Snake Draft has no money: each side's picks so far instead.
          {...(s.snake
            ? {
                userFigure: `${filledCount(s.userRoster)}/${s.userRoster.length}`,
                cpuFigure: `${filledCount(s.cpuRoster)}/${s.cpuRoster.length}`,
              }
            : s.cut
              ? {
                  // You Cut, I Choose has no money: each side's role instead.
                  userFigure: s.cut.cutter === "user" ? "Cutter" : "Chooser",
                  cpuFigure: s.cut.cutter === "cpu" ? "Cutter" : "Chooser",
                }
              : {})}
        />
        <div className="flex flex-1 flex-col gap-6 px-4 py-6">
          <GameInfoButtons
            mode={matchMode(match)}
            poolId={s.category}
            taken={takenFrom([
              { name: "You", mine: true, roster: s.userRoster },
              { name: opp, mine: false, roster: s.cpuRoster },
            ])}
            className="-mb-3"
          />
          {matchMode(match) === "full-gm" && <FullGmDraftPanel moneyLeft={s.userBudget} />}
          <ModeRuleNote state={s} />
          {s.steal && <StealStatus draft={s} opponent={opp} />}
          {s.mulligan && <MulliganStatus draft={s} opponent={opp} />}
          {s.market && <MarketTicker draft={s} />}
          {s.tags && <TagStatus draft={s} opponent={opp} />}
          <ChemistryOffNote category={s.category} />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
            {/* One roster at a time, switched with tabs, on a court wide enough for each starter to stand at his
                spot as a card (as on every game against the CPU: DraftBoard); the player up and the bid pad beside it
                (above it on a phone). */}
            <div className="order-2 flex min-w-0 flex-col gap-3 md:order-1">
              <h2 className="sr-only">{rosterTab === "mine" ? "Your roster" : `${opp}\u2019s roster`}</h2>
              <RosterTabs
                always
                value={rosterTab}
                onChange={setRosterTab}
                tabs={[
                  {
                    id: "mine",
                    label: "Your Roster",
                    stats: rosterTabStats({
                      money: s.userBudget,
                      figure: s.snake
                        ? null
                        : s.cut
                          ? [s.cut.cutter === "user" ? "Cutter" : "Chooser", "Role"]
                          : undefined,
                      filled: filledCount(s.userRoster),
                      spots: s.userRoster.length,
                      power: liveTeamScore(s, "user"),
                      mine: true,
                    }),
                    activeClass: "bg-brand-500/15 text-brand-400",
                  },
                  {
                    id: "opp",
                    label: `${opp}\u2019s Roster`,
                    stats: rosterTabStats({
                      money: s.cpuBudget,
                      figure: s.snake
                        ? null
                        : s.cut
                          ? [s.cut.cutter === "cpu" ? "Cutter" : "Chooser", "Role"]
                          : undefined,
                      filled: filledCount(s.cpuRoster),
                      spots: s.cpuRoster.length,
                      power: liveTeamScore(s, "cpu"),
                      mine: false,
                    }),
                    activeClass: "bg-neutral-800 text-neutral-200",
                  },
                ]}
              />
              {rosterTab === "mine" ? (
                <SeatCourt
                  court={wornCourt(myStyle)}
                  labels={s.userRoster.slice(0, ROSTER_SIZE).map((_, i) => rules.slotLabels[i])}
                  seats={mySlots.slice(0, ROSTER_SIZE)}
                  bench={mySlots.length > ROSTER_SIZE ? mySlots.slice(ROSTER_SIZE) : undefined}
                />
              ) : (
                <SeatCourt
                  court={wornCourt(oppStyle)}
                  labels={s.cpuRoster.slice(0, ROSTER_SIZE).map((_, i) => rules.slotLabels[i])}
                  seats={oppSlots.slice(0, ROSTER_SIZE)}
                  bench={oppSlots.length > ROSTER_SIZE ? oppSlots.slice(ROSTER_SIZE) : undefined}
                />
              )}
            </div>

            <div ref={centerRef} className="order-1 flex min-w-0 flex-col items-center gap-4 md:order-2">
              <SeatNotice match={match} userId={user.id} opp={opp} />
              {last && !s.snake && !s.cut && (
                <p
                  key={s.history.length}
                  className={`animate-pop w-full rounded-xl border px-3 py-2 text-center ${
                    s.phase === "placing"
                      ? "border-brand-500/40 bg-brand-500/5 text-sm text-neutral-300"
                      : "border-neutral-800 bg-neutral-900/60 text-xs text-neutral-400"
                  }`}
                >
                  Last round: <span className="font-semibold text-neutral-200">{last.player.name}</span> &mdash; you{" "}
                  {last.userPassed ? "passed" : `$${last.userBid}`}, {opp}{" "}
                  {last.cpuPassed ? "passed" : `$${last.cpuBid}`} <Icon name="arrow_forward" />{" "}
                  <span className={last.winner === "user" ? "font-bold text-brand-400" : "font-bold text-neutral-300"}>
                    {last.winner === "user"
                      ? "you won"
                      : last.winner === "cpu"
                        ? `${opp} won`
                        : "tie, back in the pool"}
                    {last.coinFlip ? " (coin flip)" : last.moneyTie ? " (more money left)" : ""}
                  </span>
                  {last.given && last.winner ? (
                    <span className="text-neutral-300">
                      {" "}
                      · you get {(last.winner === "user" ? last.given.better : last.given.worse).name}
                    </span>
                  ) : null}
                  {last.stolen ? (
                    <span className="text-amber-300">
                      {" "}
                      · stolen by {last.stolen.by === "user" ? "you" : opp} for ${last.stolen.price}
                    </span>
                  ) : null}
                  {last.lostBid ? (
                    <span className="text-amber-300">
                      {" "}
                      · {last.winner === "user" ? opp : "you"} still paid ${last.lostBid}
                    </span>
                  ) : null}
                </p>
              )}

              {s.tags && tagging(s) && s.phase === "nominating" && (
                <>
                  {match.format === "live" ? (
                    <LiveClock
                      key={match.round_deadline ?? "none"}
                      deadline={match.round_deadline}
                      onExpire={() => void matchAction({ op: "timeout", id: match.id }).then(() => void refresh())}
                    />
                  ) : (
                    <AsyncClock match={match} userId={user.id} label="Time to tag" onTimeout={refresh} />
                  )}
                  <TagPicker
                    draft={s}
                    opponent={opp}
                    disabled={busy}
                    onTag={(playerId) => void act({ op: "nominate", id: match.id, playerId, passed: true })}
                  />
                </>
              )}

              {s.cut && s.phase === "nominating" && (
                <>
                  {match.format === "live" ? (
                    <LiveClock
                      key={match.round_deadline ?? "none"}
                      deadline={match.round_deadline}
                      onExpire={() => void matchAction({ op: "timeout", id: match.id }).then(() => void refresh())}
                    />
                  ) : (
                    <AsyncClock match={match} userId={user.id} label="Time to move" onTimeout={refresh} />
                  )}
                  <CutChoosePanel
                    draft={s}
                    opponent={opp}
                    disabled={busy}
                    onCut={(ids) =>
                      void (async () => {
                        // A split is five moves, one player into Team A at a time.
                        for (const playerId of ids.filter((id) => !s.cut!.teamA.includes(id))) {
                          await act({ op: "nominate", id: match.id, playerId, passed: true });
                        }
                      })()
                    }
                    onChoose={(playerId) => void act({ op: "nominate", id: match.id, playerId, passed: true })}
                  />
                  <p className="text-2xs text-neutral-600">
                    {match.format === "live"
                      ? "Run out of time and the best player left goes to Team A (or you take the team with the best player)."
                      : `You have a day a move. Run out and ${opp} can call time: the best player left goes to Team A, or you take the team with the best player.`}
                  </p>
                </>
              )}

              {s.snake && s.phase === "nominating" && (
                <>
                  {match.format === "live" ? (
                    <LiveClock
                      key={match.round_deadline ?? "none"}
                      deadline={match.round_deadline}
                      onExpire={() => void matchAction({ op: "timeout", id: match.id }).then(() => void refresh())}
                    />
                  ) : (
                    <AsyncClock match={match} userId={user.id} label="Time to pick" onTimeout={refresh} />
                  )}
                  <SnakePicker
                    draft={s}
                    opponent={opp}
                    disabled={busy}
                    onPick={(playerId) => void act({ op: "nominate", id: match.id, playerId, passed: true })}
                  />
                  <p className="text-2xs text-neutral-600">
                    {match.format === "live"
                      ? "Run out of time and the best player left is picked for you."
                      : `You have a day a pick. Run out and ${opp} can call time: the best player left is picked for you.`}
                  </p>
                </>
              )}

              {s.pick && (s.phase === "nominating" || s.phase === "bidding") && (
                <>
                  {match.format === "live" ? (
                    <LiveClock
                      key={match.round_deadline ?? "none"}
                      deadline={match.round_deadline}
                      onExpire={() => void matchAction({ op: "timeout", id: match.id }).then(() => void refresh())}
                    />
                  ) : (
                    <AsyncClock
                      match={match}
                      userId={user.id}
                      label={s.phase === "bidding" ? "Time to bid" : "Time to pick"}
                      onTimeout={refresh}
                    />
                  )}
                  <PickAuctionBoard
                    draft={s}
                    opponent={opp}
                    disabled={busy}
                    onPick={(playerId) => void act({ op: "nominate", id: match.id, playerId, passed: true })}
                    controls={
                      s.userBudget < 1 ? (
                        <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-center text-sm text-neutral-400">
                          You&rsquo;re out of money, so you bid $0 on every pick; the edge decides ties.
                        </p>
                      ) : view.myBidIn ? (
                        <div className="w-full rounded-xl border border-brand-500/40 bg-brand-500/5 px-4 py-3 text-center">
                          <p className="text-sm font-semibold text-brand-300">
                            Locked in: {myBid ? (myBid.passed ? "pass" : `$${myBid.amount}`) : "your bid"}
                          </p>
                          <p className="mt-1 text-xs text-neutral-500">
                            {view.opponentBidIn ? `${opp} has bid too.` : `Waiting for ${opp}.`}
                          </p>
                        </div>
                      ) : (
                        <BidInput
                          key={`pick-${match.turn}`}
                          budget={s.userBudget}
                          opponentBudget={s.cpuBudget}
                          disabled={busy}
                          disabledReason="Sending your bid…"
                          timed={false}
                          onSubmit={(amount) => void act({ op: "bid", id: match.id, passed: false, amount })}
                          onPass={() => void act({ op: "bid", id: match.id, passed: true })}
                        />
                      )
                    }
                  />
                  <p className="text-2xs text-neutral-600">
                    {match.format === "live"
                      ? "Run out of time to bid and you pass; to pick and the best player left is yours."
                      : `You have a day a move. Run out and ${opp} can call time: a pass, or the best player left.`}
                  </p>
                </>
              )}

              {!s.snake &&
                !s.cut &&
                !s.pick &&
                !tagging(s) &&
                s.phase === "nominating" &&
                s.nomination &&
                (() => {
                  const mine = s.nomination.next === "user";
                  const picked =
                    mine && nominee && nominee.turn === match.turn
                      ? (s.queue.find((p) => p.id === nominee.id) ?? null)
                      : null;
                  const send = (passed: boolean, amount = 0) =>
                    void act({ op: "nominate", id: match.id, playerId: picked!.id, passed, amount }, () =>
                      setNominee(null),
                    );
                  return (
                    <>
                      {match.format === "live" ? (
                        <LiveClock
                          key={match.round_deadline ?? "none"}
                          deadline={match.round_deadline}
                          onExpire={() => void matchAction({ op: "timeout", id: match.id }).then(() => void refresh())}
                        />
                      ) : (
                        <AsyncClock match={match} userId={user.id} label="Time to nominate" onTimeout={refresh} />
                      )}
                      {!mine ? (
                        <NominationWaiting opponent={opp} />
                      ) : !picked ? (
                        <NominationPicker
                          draft={s}
                          disabled={busy}
                          onPick={(id) => setNominee({ turn: match.turn, id })}
                        />
                      ) : (
                        <>
                          <p className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-0.5 text-2xs font-semibold text-amber-300">
                            <Icon name="my_location" /> You&rsquo;re putting up
                          </p>
                          <PlayerCard key={picked.id} player={picked} showRating size="md" />
                          {falling ? (
                            match.round_deadline ? (
                              <FallingMatchClock
                                key={match.round_deadline}
                                deadline={match.round_deadline}
                                myBudget={s.userBudget}
                                theirBudget={s.cpuBudget}
                                disabled={busy}
                                onGrab={() => void act({ op: "grab", id: match.id, turn: match.turn })}
                                onExpire={() =>
                                  void matchAction({ op: "timeout", id: match.id }).then(() => void refresh())
                                }
                              />
                            ) : (
                              <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-center text-sm text-neutral-400">
                                The clock starts once you&rsquo;re both here and ready.
                              </p>
                            )
                          ) : s.userBudget < 1 ? (
                            <button className={primaryBtn} disabled={busy} onClick={() => send(false, 0)}>
                              Put {picked.name} up (you bid $0)
                            </button>
                          ) : (
                            <BidInput
                              key={`nom-${match.turn}-${picked.id}`}
                              budget={bidCap}
                              opponentBudget={s.cpuBudget}
                              disabled={busy}
                              disabledReason="Sending your nomination…"
                              timed={false}
                              onSubmit={(amount) => send(false, amount)}
                              onPass={() => send(true)}
                            />
                          )}
                          <button
                            className="text-xs font-semibold text-neutral-500 hover:text-neutral-300"
                            disabled={busy}
                            onClick={() => setNominee(null)}
                          >
                            <Icon name="arrow_back" /> Pick someone else
                          </button>
                        </>
                      )}
                      <p className="text-2xs text-neutral-600">
                        {mine
                          ? match.format === "live"
                            ? "Run out of time and the best player left goes up for you."
                            : `You have a day. Run out and ${opp} can call time: the best player left goes up for you.`
                          : `Then ${opp} bids on them, and you bid too.`}
                      </p>
                    </>
                  );
                })()}

              {s.phase === "bidding" && s.currentPlayer && (
                <>
                  <NominatedBy draft={s} opponent={opp} />
                  <MulliganRedoNote draft={s} opponent={opp} />
                  {s.market && <MarketQuote draft={s} player={s.currentPlayer} />}
                  {falling ? null : match.format === "live" ? (
                    <LiveClock
                      key={match.round_deadline ?? "none"}
                      deadline={match.round_deadline}
                      onExpire={() => void matchAction({ op: "timeout", id: match.id }).then(() => void refresh())}
                    />
                  ) : (
                    <AsyncClock match={match} userId={user.id} label="Time to bid" onTimeout={refresh} />
                  )}
                  {mystery ? (
                    <>
                      <MysteryCard revealed={hints.revealed as RevealedHints} />
                      <HintShop
                        bought={hintsBought(hints.revealed as RevealedHints)}
                        budget={s.userBudget}
                        spent={hints.spent}
                        disabled={busy || view.myBidIn}
                        onBuy={(hint) => void act({ op: "hint", id: match.id, hint }).then(() => void hints.reload())}
                      />
                    </>
                  ) : s.giveTake && giveTakePairOf(s, s.currentPlayer.id) ? (
                    // Give and Take: the pair up, then all five pairs and how each went.
                    <>
                      <GiveTakePairCard pair={giveTakePairOf(s, s.currentPlayer.id)!} opponent={opp} />
                      <GiveTakeBoard draft={s} opponent={opp} />
                    </>
                  ) : (
                    <PlayerCard key={s.currentPlayer.id} player={s.currentPlayer} showRating size="md" />
                  )}
                  {/* Open Book (matches from before Dec 20 2026): both GMs see every player still to come, in order. */}
                  {matchMode(match) === "open-book" && <UpNext draft={s} />}
                  {/* Locker Room: what the player up would do for each side, and each side's bonuses. */}
                  {s.lockerRoom && <LockerRoomPanel draft={s} opponent={opp} />}
                  {matchMode(match) === "luxury-tax" && <LuxuryTaxMeter draft={s} opponent={opp} />}
                  {s.war ? (
                    // Bidding War: raise $1 or drop out on your turn, on the server's clock.
                    <BiddingWarPanel
                      draft={s}
                      opponent={opp}
                      seconds={WAR_LIVE_SECONDS}
                      deadline={match.round_deadline ? new Date(match.round_deadline).getTime() : null}
                      disabled={busy}
                      onRaise={() => void act({ op: "raise", id: match.id, price: s.war!.price })}
                      onDrop={() => void act({ op: "drop", id: match.id, price: s.war!.price })}
                    />
                  ) : s.userBudget < 1 ? (
                    <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-center text-sm text-neutral-400">
                      You&rsquo;re out of budget, so you bid $0 automatically &mdash; you still get anyone {opp} passes
                      on.
                    </p>
                  ) : view.myBidIn ? (
                    <div className="w-full rounded-xl border border-brand-500/40 bg-brand-500/5 px-4 py-3 text-center">
                      <p className="text-sm font-semibold text-brand-300">
                        Locked in: {myBid ? (myBid.passed ? "pass" : `$${myBid.amount}`) : "your bid"}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        {match.format === "live"
                          ? `Waiting for ${opp}, or the clock.`
                          : `Waiting for ${opp}. You can close this page — the match will be here when you come back.`}
                      </p>
                    </div>
                  ) : (
                    <BidInput
                      key={`${match.turn}-${s.currentPlayer.id}`}
                      budget={bidCap}
                      opponentBudget={s.cpuBudget}
                      disabled={busy}
                      disabledReason="Sending your bid…"
                      timed={false}
                      onSubmit={(amount) => void act({ op: "bid", id: match.id, passed: false, amount })}
                      onPass={() => void act({ op: "bid", id: match.id, passed: true })}
                    />
                  )}
                  <p className="text-xs text-neutral-500">
                    {!falling && !s.war && (
                      <IconText text={view.opponentBidIn ? `✓ ${opp} has bid` : `${opp} hasn't bid yet`} />
                    )}
                    {match.format === "live" && (
                      <span className="ml-2">
                        {here.size > 1 ? (
                          <IconText className="text-emerald-400" text={`● ${opp} is here`} />
                        ) : (
                          <IconText className="text-neutral-600" text={`○ ${opp} isn’t on the page`} />
                        )}
                      </span>
                    )}
                  </p>
                  {!view.myBidIn && !falling && !s.war && (
                    <p className="-mt-2 text-2xs text-neutral-600">
                      {match.format === "live"
                        ? "If the clock runs out before you bid, you pass."
                        : `You have a day per bid. Run out and ${opp} can call time, which counts as a pass.`}
                    </p>
                  )}
                </>
              )}
              <GameNav origin={backTargetOf(match)} />

              {s.phase === "placing" &&
                s.pendingEntry &&
                match.round_deadline &&
                (match.format === "live" ? (
                  <LiveClock
                    key={match.round_deadline}
                    label={myPlacement ? "Time to place" : `${opp} is placing`}
                    deadline={match.round_deadline}
                    onExpire={() => void matchAction({ op: "timeout", id: match.id }).then(() => void refresh())}
                  />
                ) : (
                  <AsyncClock
                    match={match}
                    userId={user.id}
                    label={myPlacement ? "Time to place" : `${opp} is placing`}
                    onTimeout={refresh}
                  />
                ))}
              {s.phase === "placing" &&
                s.pendingEntry &&
                (myPlacement ? (
                  <p className="rounded-xl border border-brand-500/40 bg-brand-500/10 px-4 py-2 text-center text-sm font-semibold text-brand-300">
                    {penaltyMode
                      ? `You won ${s.pendingEntry.player.name}! No open slot is a natural fit — pick one (penalty shown).`
                      : `You won ${s.pendingEntry.player.name}! Choose a roster slot.`}
                  </p>
                ) : (
                  <p className="rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-3 text-center text-sm text-neutral-400">
                    {opp} won {s.pendingEntry.player.name} and is choosing a slot&hellip;
                  </p>
                ))}

              {s.phase === "stealing" && (s.steal?.offer || s.mulligan?.offer) && (
                <>
                  {match.round_deadline &&
                    (match.format === "live" ? (
                      <LiveClock
                        key={match.round_deadline}
                        label={s.pendingSide === "user" ? "Time to decide" : `${opp} is deciding`}
                        deadline={match.round_deadline}
                        onExpire={() => void matchAction({ op: "timeout", id: match.id }).then(() => void refresh())}
                      />
                    ) : (
                      <AsyncClock
                        match={match}
                        userId={user.id}
                        label={s.pendingSide === "user" ? "Time to decide" : `${opp} is deciding`}
                        onTimeout={refresh}
                      />
                    ))}
                  {s.mulligan?.offer ? (
                    <MulliganOfferPanel
                      draft={s}
                      opponent={opp}
                      disabled={busy}
                      onDecide={(take) => void act({ op: "steal", id: match.id, take })}
                    />
                  ) : (
                    <StealOfferPanel
                      draft={s}
                      opponent={opp}
                      disabled={busy}
                      onDecide={(take) => void act({ op: "steal", id: match.id, take })}
                    />
                  )}
                  <p className="text-2xs text-neutral-600">
                    {match.format === "live"
                      ? "Run out of time and he stays where he is."
                      : `You have a day. Run out and ${opp} can call time: he stays where he is.`}
                  </p>
                </>
              )}

              {s.market && <MarketMoves draft={s} opponent={opp} />}

              {errorLine}

              {canClaimForfeit(match, user.id) && (
                <button
                  className="text-xs font-semibold text-neutral-500 underline underline-offset-2 hover:text-brand-400"
                  disabled={busy}
                  onClick={() => void act({ op: "forfeit", id: match.id })}
                >
                  {opp} hasn&rsquo;t moved in 3 days &mdash; claim the win
                </button>
              )}
              <MatchExits match={match} userId={user.id} opp={opp} busy={busy} act={act} />
            </div>
          </div>

          {s.history.length > 0 && (
            <DraftHistory history={s.history} opponent={opp} packages={s.packages} picks={!!s.snake} />
          )}
        </div>
      </main>
    </XFactorProvider>
  );
}

function FinishedMatch({
  match,
  userId,
  onRematch,
  busy,
  errorLine,
}: {
  match: MatchRow;
  userId: string;
  onRematch: () => void;
  busy: boolean;
  errorLine: React.ReactNode;
}) {
  const view = viewFor(match, userId);
  const s = view.state!;
  const opp = view.opponentName;
  const oppStyle = useGmStyle(match.host_id === userId ? match.guest_id : match.host_id);
  const change = view.myRatingChange;
  const myCourt = wornCourt(useMyStyle());
  const won = match.winner_id === userId;
  // One AI recap per match, written by the server and shared by both
  // players; the template recap shows until it arrives (or if it can't).
  const aiRecap = match.series?.recap?.text;
  const recap =
    view.series && match.status === "done"
      ? (aiRecap ?? personalizeRecap(generateSeriesNarrative(view.series, s.userRoster, s.cpuRoster), opp))
      : undefined;
  const asked = useRef(false);
  // The server saved this match to both players' histories: check for unlocks.
  useEffect(() => {
    if (match.status === "done") announcePlayed();
  }, [match.id, match.status]);
  useEffect(() => {
    if (asked.current || match.status !== "done" || !match.series) return;
    const r = match.series.recap;
    if (r?.text || r?.failed) return;
    asked.current = true;
    void matchAction({ op: "recap", id: match.id });
  }, [match.id, match.status, match.series]);

  const mode = matchMode(match);
  const moneyLeft = (side: "user" | "cpu") => (mode === "full-gm" ? (side === "user" ? s.userBudget : s.cpuBudget) : 0);
  const userStrength = modeStrength(mode, s.userRoster, match.category, moneyLeft("user"), s.packages);
  const oppStrength = modeStrength(mode, s.cpuRoster, match.category, moneyLeft("cpu"), s.packages);
  // Package Deal: show each side's best five, the lineup that played (its weakest fit cut).
  const shown = s.packages
    ? {
        ...s,
        userRoster: expandPackageRoster(s, s.userRoster).roster,
        cpuRoster: expandPackageRoster(s, s.cpuRoster).roster,
      }
    : s;
  const series = view.series;
  const resultText =
    match.status === "forfeit"
      ? won
        ? `${opp.toUpperCase()} FORFEITED · YOU WIN`
        : `YOU FORFEITED TO ${opp.toUpperCase()}`
      : series
        ? `${won ? "YOU WIN" : "YOU LOSE"} ${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)}`
        : undefined;

  return (
    <>
      <SiteHeader />
      <ModeResults
        draft={shown}
        series={series ?? { games: [], userWins: 0, cpuWins: 0, winner: won ? "user" : "cpu" }}
        seriesTitle={seriesTitle(mode)}
        resultText={resultText}
        opponent={opp}
        courts={{ user: myCourt, opp: wornCourt(oppStyle) }}
        userStrength={userStrength}
        cpuStrength={oppStrength}
        savedRecap={recap ? { text: recap, source: aiRecap ? "ai" : "template" } : null}
        status={
          <div className="flex flex-col gap-3">
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-brand-400">
                Head-to-head &middot; {gameMode(mode).name}
                {match.xfactor ? (
                  <>
                    {" "}
                    · <Icon name="star_shine" /> X-Factor
                  </>
                ) : (
                  ""
                )}{" "}
                &middot; <PoolLabel id={match.category} name={categoryName(match.category)} />
              </p>
              {match.xfactor && <p className="mt-1 text-2xs text-neutral-500">X-Factor games aren&rsquo;t rated.</p>}
              {change !== null && (
                <RatingLine label={`${gameMode(mode).name} rating`} change={change} after={view.myRatingAfter} />
              )}
            </div>
            {shown.market && <MarketMoves draft={shown} opponent={opp} />}
            {mode === "full-gm" && <FullGmFrontOffice draft={s} opponent={opp} />}
          </div>
        }
        actions={
          <>
            {series && match.status === "done" && (
              // Sharing sits apart from the way out, so the two rows don't read as one group.
              <div className="mb-8 flex flex-wrap items-center justify-center gap-3">
                <CopyScoreBlock series={series} userRoster={s.userRoster} category={match.category} opponent={opp} />
                <ShareButton
                  params={{
                    k: "result",
                    m: match.id,
                    w: won ? 1 : 0,
                    s: `${series.userWins}-${series.cpuWins}`,
                    o: opp,
                    c: match.category,
                    p: lineupIds(s.userRoster),
                  }}
                  text={`${won ? "Beat" : "Lost to"} ${opp} ${Math.max(series.userWins, series.cpuWins)}-${Math.min(series.userWins, series.cpuWins)} on Courtside GM. Think you can do better?`}
                />
              </div>
            )}
            {errorLine}
            <ResultActions
              origin={backTargetOf(match)}
              mode={match.xfactor ? "xfactor" : matchMode(match)}
              vs={backTargetOf(match) === "custom" ? "friend" : undefined}
              onRunItBack={onRematch}
              disabled={busy}
            />
          </>
        }
      />
    </>
  );
}

/**
 * The day-long clock on an async move. When it runs out, the player who is
 * waiting calls time automatically (the late player passes); the late player
 * can still move until then.
 */
function AsyncClock({
  match,
  userId,
  label,
  onTimeout,
}: {
  match: MatchRow;
  userId: string;
  label: string;
  onTimeout: () => Promise<void> | void;
}) {
  if (!match.round_deadline) return null;
  return (
    <div className="-mt-1 flex justify-center">
      <LiveClock
        key={match.round_deadline}
        small
        label={label}
        warnAt={3600}
        deadline={match.round_deadline}
        onExpire={() => {
          if (canCallTime(match, userId))
            void matchAction({ op: "timeout", id: match.id }).then(() => void onTimeout());
        }}
      />
    </div>
  );
}

/** Who the CPU is playing for, and how close a no-show is to that. */
function SeatNotice({ match, userId, opp }: { match: MatchRow; userId: string; opp: string }) {
  const side = sideOf(match, userId);
  if (!side) return null;
  const host = side === "user";
  const meCpu = host ? match.host_cpu : match.guest_cpu;
  // Bots always play their own seat; that's not a CPU covering for someone.
  const oppCpu = (host ? match.guest_cpu : match.host_cpu) && !isBot(host ? match.guest_id : match.host_id);
  const myMisses = (host ? match.host_misses : match.guest_misses) ?? 0;
  const limit = missesToTakeover(match.format);
  const box = "w-full rounded-xl border px-4 py-2.5 text-center text-xs";
  if (meCpu) {
    return (
      <p className={`${box} border-sky-500/40 bg-sky-500/10 text-sky-200`}>
        You missed {limit} moves in a row, so the CPU has been playing for you. Make a move to take your seat back.
      </p>
    );
  }
  if (oppCpu) {
    return (
      <p className={`${box} border-sky-500/40 bg-sky-500/10 text-sky-200`}>
        {opp} went quiet, so the CPU is playing for them now. If {opp}&rsquo;s side wins, the match is unrated.
      </p>
    );
  }
  if (myMisses > 0) {
    return (
      <p className={`${box} border-brand-500/40 bg-brand-500/10 text-brand-200`}>
        You ran out of time {myMisses === 1 ? "once" : `${myMisses} times`} in a row. Miss {limit - myMisses} more and
        the CPU plays for you.
      </p>
    );
  }
  return null;
}

/**
 * Ways out of a match in progress: call it off when the other side went quiet,
 * or resign with the white flag above the chat button (after a confirmation).
 */
function MatchExits({
  match,
  userId,
  opp,
  busy,
  act,
}: {
  match: MatchRow;
  userId: string;
  opp: string;
  busy: boolean;
  act: (body: { op: "calloff" | "resign"; id: string }) => Promise<void> | void;
}) {
  if (match.status !== "active") return null;
  const btn = "rounded-xl border px-4 py-2 text-xs font-bold transition active:scale-[0.98] disabled:opacity-50";
  return (
    <>
      {canCallOff(match, userId) && (
        <div className="mt-3 flex flex-col items-center gap-2">
          <button
            className={`${btn} border-neutral-700 bg-neutral-800 text-neutral-300 hover:bg-neutral-700`}
            disabled={busy}
            onClick={() => void act({ op: "calloff", id: match.id })}
          >
            {opp} went quiet — call it off (no rating change)
          </button>
        </div>
      )}
      <ResignFlag
        aboveChat
        what={`${opp} wins the match. It counts as a loss on your rating.`}
        onResign={() => act({ op: "resign", id: match.id })}
      />
    </>
  );
}

/** On the challenger's waiting screen: who the challenge went to. */
function ChallengeSent({ inviteeId }: { inviteeId: string }) {
  const invitee = useProfileSummary(inviteeId);
  return (
    <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-3 text-sm text-neutral-300">
      <Icon name="schedule" className="text-brand-400" /> Challenge sent to{" "}
      <span className="font-semibold text-white">{invitee?.display_name ?? "your opponent"}</span>
      <span className="text-neutral-500"> · waiting for them to accept</span>
    </p>
  );
}
