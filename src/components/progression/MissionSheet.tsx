"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Coins from "@/components/ui/Coins";
import Link from "next/link";
import Icon, { EmojiIcon } from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import { poolName } from "@/domain/players/pools";
import {
  missionGoal,
  missionRoute,
  MODE_SETS,
  POOL_GROUPS,
  type MissionContext,
} from "@/domain/progression/missionGoals";
import { missionProgressLabel, type MissionStatus } from "@/domain/progression/missions";
import { MODE_CATALOG } from "@/domain/modes/catalog";

/**
 * A mission, opened from the missions card: what it asks for in full, every pool or mode that counts for it
 * (yours dimmed with a lock if you haven't unlocked them), how far along you are, and a button straight to where
 * it's done, set up for it. One you can't do yet says why and where to unlock what it needs.
 */
export default function MissionSheet({
  mission: m,
  each,
  ctx,
  onClose,
}: {
  mission: MissionStatus;
  each: number;
  ctx: MissionContext;
  onClose: () => void;
}) {
  const goal = missionGoal(m.id);
  const route = missionRoute(goal, ctx);
  const counts =
    goal.kind === "pools"
      ? POOL_GROUPS[goal.group].pools.map((id) => ({ id, name: poolName(id), open: ctx.poolOpen(id) }))
      : goal.kind === "modes" && MODE_SETS[goal.set].length > 1
        ? MODE_SETS[goal.set].map((id) => ({
            id,
            name: MODE_CATALOG.find((x) => x.id === id)?.name ?? id,
            open: ctx.modeOpen(id),
          }))
        : [];
  return (
    <Modal labelledBy="mission-sheet-h" onClose={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
        <div className="flex items-start gap-3">
          <EmojiIcon emoji={m.emoji} className="mt-0.5 shrink-0 text-2xl text-brand-400" />
          <div className="min-w-0 flex-1">
            <h2 id="mission-sheet-h" className="text-lg font-extrabold text-white">
              {m.name}
            </h2>
            <p className="text-sm text-neutral-300">{m.description}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="shrink-0 text-neutral-500 hover:text-white">
            <Icon name="close" />
          </button>
        </div>

        {counts.length > 0 && (
          <div>
            <Eyebrow size="sm" className="mb-1.5 text-neutral-500">
              Counts in
            </Eyebrow>
            <ul className="flex flex-wrap gap-1.5">
              {counts.map((c) => (
                <li
                  key={c.id}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${
                    c.open ? "border-neutral-700 text-neutral-200" : "border-neutral-800 text-neutral-600"
                  }`}
                >
                  {!c.open && <Icon name="lock" className="text-2xs" aria-label="Locked" />}
                  {c.name}
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="text-sm text-neutral-400">
          {m.completed ? (
            <span className="font-semibold text-emerald-400">Done</span>
          ) : (
            <>
              Progress <span className="font-num text-neutral-200">{missionProgressLabel(m)}</span> · worth{" "}
              <Coins amount={each} plus />
            </>
          )}
        </p>

        {!m.completed &&
          (route.href !== null ? (
            <Link
              href={route.href}
              className="flex h-12 items-center justify-center rounded-xl bg-brand-500 font-bold text-black transition hover:bg-brand-400"
            >
              Play it
            </Link>
          ) : (
            <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-3 text-sm">
              <p className="font-semibold text-neutral-200">Can&apos;t do this one yet</p>
              <p className="text-neutral-400">{route.blocked}</p>
              <Link href={route.unlockHref} className="mt-2 inline-block font-semibold text-brand-400 hover:underline">
                See how to unlock
              </Link>
            </div>
          ))}
      </div>
    </Modal>
  );
}
