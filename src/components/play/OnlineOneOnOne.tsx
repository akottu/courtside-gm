"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/ui/Icon";
import { matchAction } from "@/hooks/matchClient";
import type { ModeInfo } from "@/domain/modes/catalog";

/** A rated 1v1: how it's played, and opening a game rather than joining the oldest one. */
export default function OnlineOneOnOne({ mode }: { mode: ModeInfo }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setBusy(true);
    setError(null);
    const res = await matchAction({ op: "create", mode: mode.id, format: "rounds", visibility: "public" });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    router.push(`/match/${res.data.id as string}`);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[13px] text-neutral-400">
        <Icon name="casino" /> Random pool · rated as {mode.name}
      </p>
      <p className="text-xs text-neutral-500">
        Some GMs are AI GMs, so there&apos;s always a game.{" "}
        <button
          onClick={() => void open()}
          disabled={busy}
          className="font-semibold text-teal-300 underline-offset-2 hover:underline disabled:opacity-50"
        >
          {busy ? "Opening…" : "Open a new game instead"}
        </button>
      </p>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
