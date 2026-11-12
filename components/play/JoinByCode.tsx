"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function JoinByCode() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    if (!supabase) return;
    const clean = code.trim().toUpperCase();
    if (clean.length !== 6) {
      setError("Join codes are 6 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    const { data } = await supabase.rpc("find_by_code", { p_code: clean });
    setBusy(false);
    const hit = ((data ?? []) as { kind: string; id: string }[])[0];
    if (!hit) setError("No open game with that code.");
    else router.push(hit.kind === "group" ? `/group/${hit.id}` : `/match/${hit.id}`);
  }

  return (
    <div className="w-full">
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && void go()}
          placeholder="HAVE A JOIN CODE?"
          maxLength={6}
          className="w-full min-w-0 rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 font-mono text-[16px] uppercase tracking-widest text-white placeholder:text-[11px] placeholder:tracking-wider placeholder:text-neutral-600 focus:border-amber-500 focus:outline-none"
        />
        <button
          onClick={() => void go()}
          disabled={busy}
          className="rounded-xl border border-neutral-700 bg-neutral-800 px-4 text-sm font-bold text-neutral-300 transition hover:bg-neutral-700 disabled:opacity-50"
        >
          Join
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}
    </div>
  );
}
