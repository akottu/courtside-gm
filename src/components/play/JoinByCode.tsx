"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/data/supabase";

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
          placeholder="Have a join code?"
          maxLength={6}
          aria-label="Join code"
          className="min-h-11 w-full min-w-0 rounded-xl border border-neutral-700 bg-surface-sunken px-3 font-mono text-[16px] uppercase tracking-widest text-white placeholder:text-xs placeholder:tracking-wider placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none"
        />
        <button
          onClick={() => void go()}
          disabled={busy}
          className="min-h-11 rounded-xl border border-neutral-700 px-4 text-sm font-semibold text-neutral-200 transition hover:border-neutral-500 disabled:opacity-50"
        >
          Join
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}
    </div>
  );
}
