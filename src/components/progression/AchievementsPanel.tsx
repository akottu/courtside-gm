"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import Icon from "@/components/ui/Icon";
import { useState } from "react";
import {
  ACHIEVEMENT_COUNT,
  ACHIEVEMENTS,
  CATEGORY_ORDER,
  type AchievementCategory,
} from "@/domain/progression/achievements";
import { equipPatch, rewardLabel, useAchievements } from "@/hooks/AchievementsContext";

/** Every achievement by category, earned ones lit up, with progress. */
export default function AchievementsPanel() {
  const { unlocked, equip } = useAchievements();
  const [openCat, setOpenCat] = useState<AchievementCategory | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const count = unlocked?.size ?? 0;

  return (
    <section id="achievements" className="scroll-mt-24 rounded-2xl border border-line bg-panel/60 p-5">
      <div className="flex items-baseline justify-between gap-3">
        <Eyebrow as="h2" size="lg" className="text-brand-400">
          Achievements
        </Eyebrow>
        <span className="font-num text-sm font-bold text-ink">
          {unlocked ? count : "…"} <span className="text-ink-faint">/ {ACHIEVEMENT_COUNT}</span>
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-panel-raised">
        <div
          className="h-full rounded-full bg-brand-500 transition-all"
          style={{ width: `${(count / ACHIEVEMENT_COUNT) * 100}%` }}
        />
      </div>

      <div className="mt-4 flex flex-col gap-1.5">
        {CATEGORY_ORDER.map((cat) => {
          const list = ACHIEVEMENTS.filter((a) => a.category === cat);
          const got = list.filter((a) => unlocked?.has(a.id)).length;
          const open = openCat === cat;
          return (
            <div key={cat} className="rounded-xl border border-line bg-panel-deep/40">
              <button
                onClick={() => setOpenCat(open ? null : cat)}
                className="flex w-full items-center justify-between px-4 py-3 text-left"
              >
                <span className="text-sm font-semibold text-ink">{cat}</span>
                <span className="flex items-center gap-3 font-num text-xs text-ink-faint">
                  {got}/{list.length}
                  <span>
                    <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
                  </span>
                </span>
              </button>
              {open && (
                <ul className="grid grid-cols-1 gap-1.5 px-3 pb-3 sm:grid-cols-2">
                  {list.map((a) => {
                    const at = unlocked?.get(a.id);
                    return (
                      <li
                        key={a.id}
                        className={`rounded-lg border px-3 py-2 ${at ? "border-brand-500/40 bg-brand-500/5" : "border-line-faint bg-panel-deep opacity-60"}`}
                      >
                        <p className={`text-xs font-bold ${at ? "text-ink" : "text-ink-muted"}`}>
                          <Icon name={at ? "trophy" : "lock"} className={at ? "text-brand-400" : ""} /> {a.name}
                        </p>
                        <p className="text-2xs text-ink-faint">{a.description}</p>
                        {at && (
                          <p className="mt-1 flex flex-wrap items-center gap-2 text-3xs text-ink-dim">
                            {new Date(at).toLocaleDateString()}
                            {a.reward && a.reward.kind !== "jersey" && (
                              <span className="text-ink-faint">
                                {(a.rewards ?? []).map(rewardLabel).join(" and ")}: for sale in the locker
                              </span>
                            )}
                            {a.reward?.kind === "jersey" && (
                              <button
                                disabled={busy !== null}
                                onClick={async () => {
                                  setBusy(a.id);
                                  await equip(equipPatch(a.reward!));
                                  setBusy(null);
                                }}
                                className="font-semibold text-brand-400 hover:text-brand-300"
                              >
                                Equip {rewardLabel(a.reward)}
                              </button>
                            )}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
