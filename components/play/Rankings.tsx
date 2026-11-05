"use client";

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import GmLabel from "@/components/GmLabel";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

interface Row {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  rating: number;
  wins: number;
  losses: number;
}

const FORMATS = { sealed: "Sealed list", rounds: "Round by round", live: "Live", group: "Group" } as const;
type Format = keyof typeof FORMATS;

/** Rankings per format: each format keeps its own rating. Online and friends games share them. */
export default function Rankings({ initial = "sealed", showAvatars = true }: { initial?: Format; showAvatars?: boolean }) {
  const { user } = useAuth();
  const [format, setFormat] = useState<Format>(initial);
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    if (!supabase) return;
    setRows(null);
    void supabase.rpc("get_pvp_leaderboard", { p_format: format, p_limit: 10 }).then(({ data, error }) => {
      setRows(error ? [] : ((data ?? []) as Row[]));
    });
  }, [format, user]);

  return (
    <section className="w-full text-left">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-widest text-amber-400">Rankings</h2>
        <div className="flex flex-wrap gap-1">
          {(Object.keys(FORMATS) as Format[]).map((f) => (
            <button
              key={f}
              onClick={() => setFormat(f)}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                format === f ? "bg-neutral-800 text-white" : "text-neutral-500 hover:text-neutral-300"
              }`}
            >
              {FORMATS[f]}
            </button>
          ))}
        </div>
      </div>
      {rows === null ? (
        <div className="h-11 animate-pulse rounded-xl bg-neutral-900/70" />
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 bg-neutral-900/40 px-4 py-4 text-center text-xs text-neutral-500">
          No {FORMATS[format].toLowerCase()} games finished yet.
        </p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {rows.map((row, i) => (
            <li
              key={row.user_id}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                row.user_id === user?.id ? "border-amber-500/50 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"
              }`}
            >
              <span className="w-5 text-center font-mono text-xs font-bold text-neutral-500">{i + 1}</span>
              {showAvatars && <Avatar name={row.display_name} url={row.avatar_url} size={26} />}
              <span className="flex min-w-0 flex-1 text-sm font-semibold text-white">
                <GmLabel name={row.display_name} style={row.avatar_url} showTitle={showAvatars} />
              </span>
              <span className="font-mono text-xs text-neutral-500">
                {row.wins}-{row.losses}
              </span>
              <span className="w-12 text-right font-mono text-sm font-bold text-amber-400">{row.rating}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
