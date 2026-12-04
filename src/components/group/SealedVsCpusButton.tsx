"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/AuthContext";
import { groupAction } from "@/hooks/groupClient";
import { GROUP_MODE_COLOR } from "@/domain/modes/modes";

/** Starts a Sealed List (or Read the Room) against seven CPU GMs, one at each level (sign-in needed: it's a saved group game). */
export default function SealedVsCpusButton({ mode = "sealed-list" }: { mode?: "sealed-list" | "read-the-room" }) {
  const { user, signInWithGoogle } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (!user) return void signInWithGoogle();
    setBusy(true);
    setError(null);
    const res = await groupAction({ op: "sealed_vs_cpus", category: null, mode });
    if (!res.ok) {
      setError(res.error);
      setBusy(false);
      return;
    }
    router.push(`/group/${res.data.id as string}`);
  }

  return (
    <div className="flex flex-col items-stretch gap-1 sm:items-end">
      <button
        onClick={() => void start()}
        disabled={busy}
        className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-[14px] px-5 text-[15px] font-extrabold text-neutral-950 transition hover:opacity-90 disabled:opacity-60"
        style={{ background: GROUP_MODE_COLOR }}
      >
        {busy ? "Starting…" : user ? "Play vs CPUs" : "Sign in to play"}
      </button>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
