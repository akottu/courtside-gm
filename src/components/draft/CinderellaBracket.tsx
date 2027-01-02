"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";

import { useState } from "react";
import { cpuTierColor, DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import {
  CINDERELLA_ROUNDS,
  REGIONS,
  type Bracket,
  type BracketGame,
  type BracketTeam,
} from "@/domain/modes/cinderella";

/** Games per region in rounds 1-4 (Round of 64 to the Elite Eight). */
const REGION_GAMES = [8, 4, 2, 1];

/** One side of a game: seed, name, level, and its points once played. */
function Side({ team, game }: { team: BracketTeam; game: BracketGame }) {
  const won = game.winner?.name === team.name && game.winner.region === team.region;
  const lost = !!game.winner && !won;
  const points = game.score ? (won ? game.score[0] : game.score[1]) : null;
  return (
    <div
      className={`flex items-center gap-1.5 px-2 py-1 text-2xs ${team.you ? "bg-amber-300/15 text-amber-200" : ""} ${
        lost ? "text-neutral-500" : "text-neutral-100"
      }`}
    >
      <span className="w-4 shrink-0 text-right font-num text-neutral-500">{team.seed}</span>
      <span className={`min-w-0 flex-1 truncate font-team ${won ? "font-bold" : ""}`}>
        {team.you ? "You" : team.name}
      </span>
      {team.level && !lost && (
        <span
          className="hidden size-1.5 shrink-0 rounded-full sm:inline-block"
          style={{ background: cpuTierColor(team.level) }}
          title={DIFFICULTY_LABELS[team.level]}
        />
      )}
      <span className="w-6 shrink-0 text-right font-num tabular-nums">{points ?? ""}</span>
    </div>
  );
}

function Game({ game }: { game: BracketGame | undefined }) {
  if (!game) {
    return <div className="h-[46px] rounded-md border border-dashed border-neutral-800" aria-hidden />;
  }
  const yours = game.a.you || game.b.you;
  return (
    <div
      className={`overflow-hidden rounded-md border ${yours ? "border-amber-300/60" : "border-neutral-800"} bg-surface`}
    >
      <Side team={game.a} game={game} />
      <div className="h-px bg-neutral-800" />
      <Side team={game.b} game={game} />
    </div>
  );
}

/** Columns of games, each column spaced to sit between the two games that feed it. */
function Columns({ columns }: { columns: { title: string; games: (BracketGame | undefined)[] }[] }) {
  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex min-w-max gap-2">
        {columns.map((c) => (
          <div key={c.title} className="flex w-40 flex-col">
            <Eyebrow size="xs" className="mb-1.5 text-center text-neutral-500">
              {c.title}
            </Eyebrow>
            <div className="flex flex-1 flex-col justify-around gap-1.5">
              {c.games.map((g, i) => (
                <Game key={i} game={g} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Cinderella's 64-team bracket (src/domain/modes/cinderella): a tab per
 * region (yours first) and the Final Four, every series played so far with
 * its score, your path outlined, CPU levels as dots.
 */
export default function CinderellaBracket({ bracket }: { bracket: Bracket }) {
  const order = [bracket.region, ...REGIONS.map((_, i) => i).filter((i) => i !== bracket.region)];
  const [tab, setTab] = useState<number | "final">(bracket.region);
  const regionColumns = (r: number) =>
    REGION_GAMES.map((n, k) => ({
      title: CINDERELLA_ROUNDS[k].short,
      games: Array.from({ length: n }, (_, i) => bracket.rounds[k]?.[r * n + i]),
    }));
  const finalColumns = [
    { title: CINDERELLA_ROUNDS[4].name, games: [bracket.rounds[4]?.[0], bracket.rounds[4]?.[1]] },
    { title: CINDERELLA_ROUNDS[5].name, games: [bracket.rounds[5]?.[0]] },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Bracket" className="grid grid-cols-4 gap-1.5">
        {order.map((r) => (
          <button
            key={r}
            role="tab"
            aria-selected={tab === r}
            onClick={() => setTab(r)}
            className={`whitespace-nowrap rounded-lg px-1 py-1.5 text-center text-xs font-semibold ${tab === r ? "bg-amber-300 text-neutral-950" : "bg-neutral-900 text-neutral-300 hover:bg-neutral-800"}`}
          >
            {REGIONS[r]}
            {r === bracket.region ? " (you)" : ""}
          </button>
        ))}
        <button
          role="tab"
          aria-selected={tab === "final"}
          onClick={() => setTab("final")}
          className={`col-span-4 rounded-lg px-3 py-1.5 text-center text-xs font-semibold ${tab === "final" ? "bg-amber-300 text-neutral-950" : "bg-neutral-900 text-neutral-300 hover:bg-neutral-800"}`}
        >
          Final Four
        </button>
      </div>
      <Columns columns={tab === "final" ? finalColumns : regionColumns(tab)} />
      {bracket.champion && (
        <p className="text-center text-sm text-neutral-300">
          <Icon name="trophy" className="text-amber-300" /> Champion:{" "}
          <span className="font-bold text-amber-300">
            {bracket.champion.you ? "You" : `(${bracket.champion.seed}) ${bracket.champion.name}`}
          </span>
          {!bracket.champion.you && ` · ${REGIONS[bracket.champion.region]}`}
        </p>
      )}
    </div>
  );
}
