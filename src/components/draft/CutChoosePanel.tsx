"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useState } from "react";
import Icon from "@/components/ui/Icon";
import { btnPrimary } from "@/components/ui";
import PlayerCard from "./PlayerCard";
import type { DraftState } from "@/domain/draft/draft";
import { CUT_TEAM_SIZE, cutStage, cutTeams, cutTeamScore } from "@/domain/modes/cutAndChoose";
import type { Player } from "@/domain/types";

/**
 * You Cut, I Choose: the cutter splits the board into two teams of five
 * (tap a player to move him between Team A and Team B, then lock it in);
 * the chooser sees both teams with their scores and takes one. While the
 * other side is busy, it says so and shows the split so far.
 */
export default function CutChoosePanel({
  draft,
  opponent = "CPU",
  onCut,
  onChoose,
  disabled = false,
}: {
  /** From this side's view. */
  draft: DraftState;
  opponent?: string;
  /** Lock in a split: Team A's five players. */
  onCut?: (teamA: number[]) => void;
  /** Take the team this player is on. */
  onChoose?: (playerId: number) => void;
  /** While a move is on its way (head-to-head). */
  disabled?: boolean;
}) {
  const cut = draft.cut;
  const stage = cutStage(draft);
  const mineToCut = stage === "cutting" && cut?.cutter === "user" && !!onCut;
  const mineToChoose = stage === "choosing" && cut?.cutter === "cpu" && !!onChoose;
  // The cutter's split while they work on it (starts from what's already locked in).
  const [teamA, setTeamA] = useState<number[]>(() => cut?.teamA ?? []);
  if (!cut || !stage || stage === "done") return null;

  if (mineToCut) {
    const inA = new Set(teamA);
    const a = draft.queue.filter((p) => inA.has(p.id));
    const b = draft.queue.filter((p) => !inA.has(p.id));
    const locked = new Set(cut.teamA);
    const toggle = (p: Player) => {
      if (locked.has(p.id)) return;
      setTeamA((t) => (t.includes(p.id) ? t.filter((id) => id !== p.id) : t.length < CUT_TEAM_SIZE ? [...t, p.id] : t));
    };
    return (
      <div className="flex w-full flex-col gap-2.5">
        <Prompt
          title={<>You cut: split the board into two teams of {CUT_TEAM_SIZE}</>}
          note={`${opponent} takes whichever team it likes; you get the other. Make them even.`}
        />
        <div className="flex flex-col gap-2">
          <TeamColumn draft={draft} label="Team A" players={a} onTap={toggle} disabled={disabled} filled />
          <TeamColumn draft={draft} label="Team B" players={b} onTap={toggle} disabled={disabled} />
        </div>
        <button
          type="button"
          className={btnPrimary}
          disabled={disabled || a.length !== CUT_TEAM_SIZE}
          onClick={() => onCut?.(teamA)}
        >
          {a.length === CUT_TEAM_SIZE ? "Lock in the split" : `Put ${CUT_TEAM_SIZE - a.length} more in Team A`}
        </button>
      </div>
    );
  }

  const { a, b } = cutTeams(draft);
  if (mineToChoose) {
    return (
      <div className="flex w-full flex-col gap-2.5">
        <Prompt title={<>{opponent} cut the board. Take a team</>} note={`${opponent} gets the other one.`} />
        <div className="flex flex-col gap-2">
          {[
            { label: "Team A", players: a },
            { label: "Team B", players: b },
          ].map((t) => (
            <div key={t.label} className="flex flex-col gap-2">
              <TeamColumn draft={draft} label={t.label} players={t.players} />
              <button
                type="button"
                className={btnPrimary}
                disabled={disabled}
                onClick={() => onChoose?.(t.players[0].id)}
              >
                Take {t.label}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2.5">
      <p className="w-full rounded-xl border border-neutral-800 bg-neutral-900/50 px-4 py-3 text-center text-sm font-semibold text-neutral-300">
        <span className="animate-pulse">
          <Icon name="cake" />{" "}
          {stage === "cutting" ? `${opponent} is splitting the board…` : `${opponent} is choosing a team…`}
        </span>
      </p>
      <div className="flex flex-col gap-2">
        <TeamColumn draft={draft} label="Team A" players={a} filled />
        <TeamColumn draft={draft} label="Team B" players={b} />
      </div>
    </div>
  );
}

function Prompt({ title, note }: { title: React.ReactNode; note: string }) {
  return (
    <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-center">
      <p className="text-sm font-bold text-amber-300">
        <Icon name="cake" /> {title}
      </p>
      <p className="text-2xs text-neutral-400">{note}</p>
    </div>
  );
}

/** One team's column: its players (tap to move them, when `onTap`) and its score once it's full. */
function TeamColumn({
  draft,
  label,
  players,
  onTap,
  disabled = false,
  filled = false,
}: {
  draft: DraftState;
  label: string;
  players: Player[];
  onTap?: (p: Player) => void;
  disabled?: boolean;
  filled?: boolean;
}) {
  const sorted = [...players].sort((x, y) => y.rating - x.rating);
  const full = players.length === CUT_TEAM_SIZE;
  return (
    <section
      aria-label={label}
      className={`flex min-w-0 flex-col gap-1.5 rounded-xl border p-2 ${
        filled ? "border-brand-500/30 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"
      }`}
    >
      <Eyebrow as="h3" size="sm" className="flex items-center justify-between px-1 text-neutral-400">
        <span>
          {label} <span className="font-num normal-case tracking-normal text-neutral-500">{players.length}</span>
        </span>
        {full && (
          <span className="font-num text-xs normal-case tracking-normal text-white">
            Team {cutTeamScore(draft, players).toFixed(1)}
          </span>
        )}
      </Eyebrow>
      {sorted.map((p) =>
        onTap ? (
          <button
            key={p.id}
            type="button"
            disabled={disabled}
            onClick={() => onTap(p)}
            className="rounded-xl text-left transition hover:ring-1 hover:ring-amber-400 disabled:opacity-50"
          >
            <PlayerCard player={p} showRating size="row" />
          </button>
        ) : (
          <div key={p.id}>
            <PlayerCard player={p} showRating size="row" />
          </div>
        ),
      )}
    </section>
  );
}
