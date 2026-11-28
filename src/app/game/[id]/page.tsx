"use client";

import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon, { IconText } from "@/components/ui/Icon";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site/SiteHeader";
import ModeResults, { ResultButton } from "@/components/draft/ModeResults";
import { useAuth } from "@/hooks/AuthContext";
import { rebuildSavedGame } from "@/domain/modes/savedGame";
import { categoryName } from "@/domain/simulation/stats";
import { supabase } from "@/data/supabase";
import type { GameRecord } from "@/domain/gameRecord";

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

const MODE_LABELS: Record<string, string> = {
  cpu: "vs CPU",
  pvp_async: "Head-to-head",
  pvp_live: "Head-to-head · Live",
  blacktop: "🏀 Blacktop 3v3",
  "full-gm": "📋 Full GM",
  gauntlet: "🔥 Gauntlet",
  "playoff-run": "🏆 Playoff Run",
  career: "📈 Story Mode",
  mystery: "❓ Mystery",
  deficit: "📉 Deficit",
  nomination: "🎯 Nomination",
  "sunk-cost": "💸 Sunk Cost",
  xfactor: "✨ X-Factor",
  "second-price": "2️⃣ Second Price",
  "sealed-list": "📝 Sealed List",
  "package-deal": "🔗 Package Deal",
  "falling-price": "⌛ Falling Price",
  downhill: "⛷️ Downhill",
};

/** Where "Play again" goes for each mode. */
function playAgainHref(game: GameRecord): string | null {
  const mode = game.mode ?? "cpu";
  if (mode === "cpu") return `/draft?category=${game.category}&replay=1`;
  if (
    [
      "blacktop",
      "full-gm",
      "mystery",
      "nomination",
      "sunk-cost",
      "second-price",
      "sealed-list",
      "package-deal",
      "falling-price",
      "downhill",
    ].includes(mode)
  )
    return `/${mode}?category=${game.category}`;
  if (mode === "xfactor") return `/x-factor?category=${game.category}`;
  if (mode === "gauntlet") return "/gauntlet";
  if (mode === "deficit" || mode === "playoff-run" || mode === "career") return `/${mode}`;
  return null;
}

/**
 * A saved game, shown with the same recap screen players see right after
 * the draft: lineups with penalties and chemistry, the games, the result,
 * the recap, draft history and highlights.
 */
export default function GamePage({ params }: { params: { id: string } }) {
  const { user } = useAuth();
  const [game, setGame] = useState<GameRecord | null>(null);
  const [ownerName, setOwnerName] = useState("GM");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    void supabase
      .from("games")
      .select("*, profiles!inner(display_name)")
      .eq("id", params.id)
      .single()
      .then(({ data }) => {
        if (data) {
          const profile = (data as Record<string, unknown>).profiles as { display_name: string } | null;
          setOwnerName(profile?.display_name ?? "GM");
          setGame(data as unknown as GameRecord);
        }
        setLoading(false);
      });
  }, [params.id]);

  const rebuilt = useMemo(() => {
    if (!game) return null;
    try {
      return rebuildSavedGame(game);
    } catch {
      return null;
    }
  }, [game]);

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-neutral-500">Loading game&hellip;</p>
        </main>
      </>
    );
  }

  if (!game || !rebuilt) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
          <p className="text-lg font-bold text-white">Game not found</p>
          <Link href="/" className="font-semibold text-amber-400">
            <Icon name="arrow_back" /> Back home
          </Link>
        </main>
      </>
    );
  }

  const mode = game.mode ?? "cpu";
  const isPvp = mode === "pvp_async" || mode === "pvp_live";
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
  if (mode === "blacktop") {
    const g = series.games[0];
    seriesTitle = "Game to 21";
    resultText = `${subject} ${series.winner === "user" ? (mine ? "WIN" : "WINS") : mine ? "LOSE" : "LOSES"}${g ? ` ${g.userScore}-${g.cpuScore}` : ""}`;
  } else if (mode === "playoff-run") {
    seriesTitle = "Playoff Run";
    resultText = game.user_won
      ? "🏆 CHAMPIONS!"
      : `ELIMINATED · ${game.series_result.split("-")[0]} ROUND${game.series_result.startsWith("1-") ? "" : "S"} WON`;
  } else if (mode === "career") {
    seriesTitle = "Season";
    resultText = game.user_won ? `🏆 CHAMPIONS · ${game.series_result} SEASON` : `SEASON OVER · ${game.series_result}`;
  }

  const again = playAgainHref(game);

  return (
    <>
      <SiteHeader />
      <ModeResults
        draft={rebuilt.draft}
        series={series}
        seriesTitle={seriesTitle}
        resultText={resultText}
        gameLabel={mode === "blacktop" ? () => "Final" : undefined}
        userStrength={rebuilt.userStrength}
        cpuStrength={rebuilt.cpuStrength}
        opponent={opponent}
        userLabel={mine ? "Your Squad" : `${ownerName}'s Squad`}
        selfName={mine ? "You" : ownerName}
        savedRecap={game.recap_text ? { text: game.recap_text, source: game.recap_source } : null}
        status={
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-neutral-500">
              <PoolLabel id={game.category} name={categoryName(game.category)} /> ·{" "}
              <IconText text={MODE_LABELS[mode] ?? mode} />
            </p>
            <p className="mt-1 text-xs text-neutral-600">
              {mine ? "" : `${ownerName} · `}
              {formatDate(game.played_at)}
            </p>
          </div>
        }
        actions={
          <>
            {mine && again && <ResultButton onClick={() => (window.location.href = again)}>Run it back</ResultButton>}
            <ResultButton variant="quiet" onClick={() => (window.location.href = "/")}>
              Home
            </ResultButton>
          </>
        }
      />
    </>
  );
}
