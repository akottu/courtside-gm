"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import ModeName from "@/components/kit/ModeName";
import { modeKindOf } from "@/domain/modes/catalog";
import { modeEngine } from "@/domain/modes/modeEngines";
import { gameMode } from "@/domain/modes/modes";
import { replayHref } from "@/domain/modes/replay";
import { isHeadToHead, modeIdOfSave, soloModeOf } from "@/domain/modes/storedModes";
import { hasSeriesOdds } from "@/domain/simulation/goingIn";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { wornCourt } from "@/domain/progression/cosmetics";
import Icon, { IconText } from "@/components/ui/Icon";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CenteredMessage from "@/components/ui/CenteredMessage";
import ModeResults, { ResultActions } from "@/components/draft/ModeResults";
import { useAuth } from "@/hooks/AuthContext";
import { useGmStyle } from "@/hooks/useGmStyle";
import { rebuildSavedGame } from "@/domain/modes/savedGame";
import { categoryName } from "@/domain/simulation/stats";
import { useSavedGame } from "@/hooks/useSavedGame";

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** A saved Standard game's header: who it was against. */
const OPPONENT_LABELS: Record<string, string> = {
  cpu: "vs CPU",
  pvp_async: "Head-to-head",
  pvp_live: "Head-to-head · Live",
};

/** Every other saved game's mode: its emoji and name, the name in its kind's colour (kit/ModeName). */
const MODE_LABELS: Record<string, [emoji: string, name: string]> = {
  blacktop: ["🏀", "Blacktop 3v3"],
  "full-gm": ["📋", "Full GM"],
  gauntlet: ["🔥", "Gauntlet"],
  "playoff-run": ["🏆", "Playoff Run"],
  career: ["📈", "Story Mode"],
  mystery: ["🔍", "Mystery"],
  deficit: ["📉", "Deficit"],
  nomination: ["🗣️", "Nomination"],
  "sunk-cost": ["💸", "Sunk Cost"],
  xfactor: ["✨", "X-Factor"],
  "second-price": ["🔖", "Second Price"],
  "open-book": ["👀", "Open Book"],
  "give-and-take": ["⚖️", "Give and Take"],
  "luxury-tax": ["💎", "Luxury Tax"],
  steal: ["🥷", "Steal"],
  "bidding-war": ["🔨", "Bidding War"],
  "sealed-list": ["📝", "Sealed List"],
  "read-the-room": ["🫂", "Read the Room"],
  "tag-team": ["🤝", "Tag Team"],
  "package-deal": ["🔗", "Package Deal"],
  "falling-price": ["⌛", "Falling Price"],
  downhill: ["⛷️", "Downhill"],
  "one-man-show": ["🎤", "One-Man Show"],
  "snake-draft": ["🐍", "Snake Draft"],
  mulligan: ["🔂", "Mulligan"],
  "locker-room": ["🚪", "Locker Room"],
  "cut-and-choose": ["🍰", "You Cut, I Choose"],
  "franchise-tag": ["🏷️", "Franchise Tag"],
  "pick-auction": ["👆", "Pick Auction"],
  "stock-market": ["📈", "Stock Market"],
};

/** The mode in a saved game's header: "vs CPU" for Standard, or the mode's icon and name. */
function ModeLabel({ mode }: { mode: string }) {
  const label = MODE_LABELS[mode];
  if (!label) return <IconText text={OPPONENT_LABELS[mode] ?? mode} />;
  return (
    <>
      <IconText text={label[0]} /> <ModeName kind={modeKindOf(mode)}>{label[1]}</ModeName>
    </>
  );
}

/**
 * A saved game, shown with the same recap screen players see right after
 * the draft: lineups with penalties and chemistry, the games, the result,
 * the recap, draft history and highlights.
 */
export default function GamePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { user } = useAuth();
  const loaded = useSavedGame(params.id);
  const game = loaded.status === "done" ? (loaded.data?.game ?? null) : null;
  const ownerName = loaded.status === "done" ? (loaded.data?.ownerName ?? "GM") : "GM";
  // Someone else's game shows their court behind their lineup.
  const ownerStyle = useGmStyle(game && game.user_id !== user?.id ? game.user_id : null);

  const rebuilt = useMemo(() => {
    if (!game) return null;
    try {
      return rebuildSavedGame(game);
    } catch {
      return null;
    }
  }, [game]);

  if (loaded.status === "loading") {
    return <CenteredMessage busy>Loading game&hellip;</CenteredMessage>;
  }
  if (loaded.status === "failed") {
    return (
      <CenteredMessage title="Couldn't load this game">Check your connection and refresh the page.</CenteredMessage>
    );
  }

  if (!game || !rebuilt) {
    return (
      <CenteredMessage
        title="Game not found"
        action={
          <Link href="/" className="font-semibold text-accent">
            <Icon name="arrow_back" /> Back home
          </Link>
        }
      />
    );
  }

  const mode = game.mode ?? "cpu";
  const isPvp = isHeadToHead(game);
  const mine = user?.id === game.user_id;
  const opponent = isPvp ? (game.opponent_name ?? "Opponent") : "CPU";
  const subject = mine ? "YOU" : ownerName.toUpperCase();
  const { series } = rebuilt;
  const score = `${series.userWins}-${series.cpuWins}`;

  let seriesTitle = "7-Game Series";
  let resultText =
    series.winner === "user"
      ? `${subject} WIN${mine ? "" : "S"} THE SERIES ${score}!`
      : `${subject} LOSE${mine ? "" : "S"} THE SERIES ${score}`;
  const engine = modeEngine(gameMode(mode).id);
  if (engine.singleGame) {
    const g = series.games[0];
    seriesTitle = engine.seriesTitle ?? seriesTitle;
    resultText = `${subject} ${series.winner === "user" ? (mine ? "WIN" : "WINS") : mine ? "LOSE" : "LOSES"}${g ? ` ${g.userScore}-${g.cpuScore}` : ""}`;
  } else if (mode === "playoff-run") {
    seriesTitle = "Playoff Run";
    resultText = game.user_won
      ? "🏆 CHAMPIONS!"
      : `ELIMINATED · ${game.series_result.split("-")[0]} ROUND${game.series_result.startsWith("1-") ? "" : "S"} WON`;
  }
  if (game.resigned) {
    // Resigned during the draft: no series was played.
    seriesTitle = "Resigned";
    resultText = `${subject} RESIGNED DURING THE DRAFT`;
  } else if (mode === "career") {
    // Story Mode games saved before /career was removed (2026-12-04).
    seriesTitle = "Season";
    resultText = game.user_won ? `🏆 CHAMPIONS · ${game.series_result} SEASON` : `SEASON OVER · ${game.series_result}`;
  }

  // Play again: the same set-up vs the CPU (none for a head-to-head game).
  const again = isPvp
    ? null
    : replayHref({ mode: soloModeOf(game.mode), category: game.category }, { savedGame: true });

  return (
    <ModeResults
      draft={rebuilt.draft}
      series={series}
      seriesTitle={seriesTitle}
      resultText={resultText}
      gameLabel={engine.singleGame ? () => "Final" : undefined}
      userStrength={rebuilt.userStrength}
      cpuStrength={rebuilt.cpuStrength}
      odds={game.resigned || !hasSeriesOdds(game.mode) ? null : undefined}
      opponent={opponent}
      userLabel={mine ? "Your Squad" : `${ownerName}'s Squad`}
      selfName={mine ? "You" : ownerName}
      courts={mine ? undefined : { user: wornCourt(ownerStyle) }}
      savedRecap={game.recap_text ? { text: game.recap_text, source: game.recap_source } : null}
      status={
        <div className="text-center">
          <Eyebrow className="text-ink-faint">
            <PoolLabel id={game.category} name={categoryName(game.category)} /> · <ModeLabel mode={mode} />
          </Eyebrow>
          <p className="mt-1 text-xs text-ink-dim">
            {mine ? "" : `${ownerName} · `}
            {formatDate(game.played_at)}
          </p>
        </div>
      }
      actions={
        <ResultActions
          origin="home"
          mode={modeIdOfSave(mode)}
          onRunItBack={mine && again ? () => router.push(again) : undefined}
        />
      }
    />
  );
}
