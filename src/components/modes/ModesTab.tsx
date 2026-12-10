"use client";

import Link from "next/link";
import Icon, { EmojiIcon } from "@/components/ui/Icon";
import { KIND_ORDER, MODE_CATALOG } from "@/domain/modes/catalog";
import { useModeStatuses } from "@/hooks/useModeStatuses";
import { MODE_UNLOCK_GAMES, type ModeStatus } from "@/domain/progression/modeUnlocks";
import { MODE_HREF } from "./modeLinks";
import ModeUnlockActions from "./ModeUnlockActions";

const VIA: Record<NonNullable<ModeStatus["via"]>, string> = {
  free: "Open from the start",
  owned: "Yours",
};

/**
 * The Shop's (and the profile's) Modes tab: every mode, in the order New game
 * lists them (runs, daily puzzles, heads up, group), which are open, which are
 * on sale, and what puts the rest on sale. Modes outside the unlock ladder
 * (the daily puzzles) are always open.
 */
export default function ModesTab() {
  const { modes, loading, buy } = useModeStatuses();
  if (loading || !modes) {
    return (
      <p className="py-8 text-center text-sm text-neutral-500">
        {loading ? "Loading your modes…" : "Sign in to unlock modes."}
      </p>
    );
  }
  const statusOf = new Map(modes.map((m) => [m.id, m]));
  const shown = MODE_CATALOG.filter((m) => !m.soon);
  const open = shown.filter((m) => statusOf.get(m.id)?.unlocked ?? true).length;
  return (
    <section aria-labelledby="modes-h" className="flex w-full flex-col gap-3">
      <div>
        <h2 id="modes-h" className="text-xs font-bold uppercase tracking-widest text-neutral-500">
          Modes · {open} of {shown.length} open
        </h2>
        <p className="mt-1 text-sm text-neutral-400">
          A mode goes on sale after {MODE_UNLOCK_GAMES} games of the one before it in its group, then it&rsquo;s yours
          for coins. Games against the CPU, online and in groups all count (a Gauntlet counts whole runs). The daily
          puzzles are always open.
        </p>
      </div>
      {KIND_ORDER.map((group) => {
        const inGroup = shown.filter((m) => m.kind === group.kind);
        if (inGroup.length === 0) return null;
        return (
          <div key={group.kind} className="flex flex-col gap-2">
            <h3 className="mt-1 text-sm font-extrabold text-white">{group.name}</h3>
            <ul className="flex flex-col gap-2">
              {inGroup.map((c) => {
                const m = statusOf.get(c.id);
                const unlocked = m?.unlocked ?? true;
                const href = MODE_HREF[c.id] ?? c.href;
                return (
                  <li
                    key={c.id}
                    className={`rounded-xl border px-4 py-3 ${unlocked ? "border-neutral-800 bg-surface" : "border-dashed border-neutral-800 bg-transparent"}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {unlocked ? (
                          <EmojiIcon emoji={c.emoji} className="shrink-0 text-[22px]" style={{ color: c.color }} />
                        ) : (
                          <Icon name="lock" className="shrink-0 text-[22px] text-neutral-500" />
                        )}
                        <div className="min-w-0">
                          <p className={`truncate font-bold ${unlocked ? "text-white" : "text-neutral-300"}`}>
                            {c.name}
                          </p>
                          <p className="text-xs text-neutral-500">
                            {!m
                              ? "Always open"
                              : m.unlocked
                                ? `${VIA[m.via!]} · ${m.played} game${m.played === 1 ? "" : "s"} played`
                                : m.forSale
                                  ? "On sale"
                                  : `Goes on sale after ${MODE_UNLOCK_GAMES} ${m.afterName} games`}
                          </p>
                        </div>
                      </div>
                      {unlocked && (
                        <Link
                          href={href}
                          className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-neutral-700 px-3.5 text-xs font-semibold text-neutral-200 hover:border-neutral-500"
                        >
                          Play
                        </Link>
                      )}
                    </div>
                    {m && !m.unlocked && (
                      <div className="mt-2.5">
                        <ModeUnlockActions status={m} buy={buy} compact />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
