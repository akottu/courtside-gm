"use client";

import Link from "next/link";
import Icon, { type IconName } from "@/components/ui/Icon";
import { usePuzzleDays } from "@/hooks/usePuzzleDays";
import { PUZZLE_MODE_COLOR } from "@/domain/modes/modes";
import { PUZZLES } from "@/domain/modes/puzzles";
import Eyebrow from "@/components/kit/Eyebrow";

/** Today's puzzles on the home page: one tile each, marked once you've played today's. */
export default function TodaysPuzzles() {
  const done = usePuzzleDays();
  return (
    <section aria-labelledby="puzzles-h" className="flex flex-col gap-2.5">
      <Eyebrow as="h2" id="puzzles-h" style={{ color: PUZZLE_MODE_COLOR }}>
        Today&apos;s puzzles
      </Eyebrow>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {PUZZLES.map((p) => {
          const result = done[p.id];
          return (
            <Link
              key={p.id}
              href={p.href}
              className="group flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 transition hover:border-line-bold"
            >
              <Icon name={p.icon as IconName} className="text-2xl" style={{ color: PUZZLE_MODE_COLOR }} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-cardtitle text-ink">{p.name}</span>
                <span className={`truncate text-xs ${result ? "text-emerald-400" : "text-ink-muted"}`}>
                  {result ? `Played today · ${result}` : p.tagline}
                </span>
              </span>
              {result ? (
                <Icon name="check" className="text-emerald-400" />
              ) : (
                <Icon name="arrow_forward" className="text-ink-faint transition group-hover:text-ink" />
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
