"use client";

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { modeInfo } from "@/components/home/modeInfo";
import { useModeStatuses } from "@/hooks/useModeStatuses";
import { MODE_UNLOCK_GAMES, type ModeStatus } from "@/domain/progression/modeUnlocks";
import { MODE_HREF } from "./modeLinks";
import ModeUnlockActions from "./ModeUnlockActions";

const VIA: Record<NonNullable<ModeStatus["via"]>, string> = {
  free: "Open from the start",
  played: "Unlocked by playing",
  owned: "Yours",
};

/** The profile's Modes tab: every mode, which are open, and how to open the rest. */
export default function ModesTab() {
  const { modes, loading, buy } = useModeStatuses();
  if (loading || !modes) {
    return (
      <p className="py-8 text-center text-sm text-neutral-500">
        {loading ? "Loading your modes…" : "Sign in to unlock modes."}
      </p>
    );
  }
  const open = modes.filter((m) => m.unlocked).length;
  return (
    <section aria-labelledby="modes-h" className="flex w-full flex-col gap-3">
      <div>
        <h2 id="modes-h" className="text-xs font-bold uppercase tracking-widest text-neutral-500">
          Modes · {open} of {modes.length} open
        </h2>
        <p className="mt-1 text-sm text-neutral-400">
          Each mode opens after {MODE_UNLOCK_GAMES} games in the one before it, or unlock it now with coins. Games
          against the CPU, online and in groups all count.
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {modes.map((m) => {
          const info = modeInfo(m.id === "group-gauntlet" ? "cut" : m.id);
          return (
            <li
              key={m.id}
              className={`rounded-xl border px-4 py-3 ${m.unlocked ? "border-neutral-800 bg-surface" : "border-dashed border-neutral-800 bg-transparent"}`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    name={m.unlocked ? info.icon : "lock"}
                    className="shrink-0 text-[22px]"
                    style={{ color: m.unlocked ? info.color : "#737373" }}
                  />
                  <div className="min-w-0">
                    <p className={`truncate font-bold ${m.unlocked ? "text-white" : "text-neutral-300"}`}>{m.name}</p>
                    <p className="text-xs text-neutral-500">
                      {m.unlocked
                        ? `${VIA[m.via!]} · ${m.played} game${m.played === 1 ? "" : "s"} played`
                        : `Opens from ${m.afterName}`}
                    </p>
                  </div>
                </div>
                {m.unlocked && MODE_HREF[m.id] && (
                  <Link
                    href={MODE_HREF[m.id]}
                    className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-neutral-700 px-3.5 text-xs font-semibold text-neutral-200 hover:border-neutral-500"
                  >
                    Play
                  </Link>
                )}
              </div>
              {!m.unlocked && (
                <div className="mt-2.5">
                  <ModeUnlockActions status={m} buy={buy} compact />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
