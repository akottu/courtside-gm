"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import ModeName from "@/components/kit/ModeName";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { EmojiIcon } from "@/components/ui/Icon";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { matchAction } from "@/hooks/matchClient";
import { gameMode } from "@/domain/modes/modes";
import { modeKindOf } from "@/domain/modes/catalog";
import { usePendingChallenges } from "@/hooks/usePendingChallenges";

/** Challenges waiting on your answer, at the top of New game's Online. */
export default function PendingChallenges() {
  const router = useRouter();
  const { challenges, refresh } = usePendingChallenges();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (challenges.length === 0) return null;

  async function answer(id: string, accept: boolean) {
    setBusy(id);
    setError(null);
    const res = await matchAction(accept ? { op: "join", id } : { op: "decline", id });
    setBusy(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (accept) router.push(`/match/${id}`);
    else void refresh();
  }

  return (
    <section className="w-full rounded-2xl border border-danger-line/30 bg-danger-fill/5 p-4">
      <Eyebrow size="sm" className="mb-2.5 flex items-center gap-2 text-danger-soft">
        <span className="h-2 w-2 rounded-full bg-danger-fill" />
        Challenges for you · {challenges.length}
      </Eyebrow>
      <ul className="flex flex-col gap-2">
        {challenges.map((c) => {
          const mode = gameMode(c.mode);
          return (
            <li
              key={c.id}
              className="flex items-center gap-3 rounded-xl border border-line bg-panel-deep/60 px-3 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">{c.host_name}</p>
                <p className="text-2xs leading-snug text-ink-faint">
                  challenged you · <EmojiIcon emoji={mode.emoji} />{" "}
                  <ModeName kind={modeKindOf(c.mode)}>{mode.name}</ModeName> · <PoolLabel id={c.category} /> ·{" "}
                  {c.format === "live" ? "Live" : c.format === "sealed" ? "Sealed list" : "Async"}
                </p>
              </div>
              <button
                onClick={() => void answer(c.id, false)}
                disabled={busy !== null}
                className="shrink-0 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-bold text-ink-muted transition hover:text-ink disabled:opacity-50"
              >
                Decline
              </button>
              <button
                onClick={() => void answer(c.id, true)}
                disabled={busy !== null}
                className="shrink-0 rounded-lg bg-accent-fill px-3 py-1.5 text-xs font-bold text-black transition hover:bg-accent-fill-bright disabled:opacity-50"
              >
                {busy === c.id ? "…" : "Accept"}
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </section>
  );
}
