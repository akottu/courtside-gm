"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { useState } from "react";
import Avatar from "@/components/ui/Avatar";
import { useProfileSearch, type ProfileMatch } from "@/hooks/useProfileSearch";

/**
 * A search box for finding a player by name or username, with results in a
 * dropdown. Each row either is a button (`onPick`) or carries its own
 * controls (`action`, given a `clear` to empty the box afterwards).
 * `order` can re-sort results (friends first, say); `badge` adds a tag.
 */
export default function PlayerSearch({
  label,
  placeholder,
  excludeId,
  limit = 5,
  onPick,
  action,
  order,
  badge,
  inputClassName = "w-full rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-[16px] text-white placeholder-neutral-500 outline-none focus:border-brand-500/50",
}: {
  label: string;
  placeholder: string;
  excludeId: string | null;
  limit?: number;
  onPick?: (player: ProfileMatch) => void;
  action?: (player: ProfileMatch, clear: () => void) => React.ReactNode;
  order?: (players: ProfileMatch[]) => ProfileMatch[];
  badge?: (player: ProfileMatch) => string | null;
  inputClassName?: string;
}) {
  const [query, setQuery] = useState("");
  const { active, searching, failed, results } = useProfileSearch(query, excludeId, limit);
  const shown = order ? order(results) : results;
  const clear = () => setQuery("");

  return (
    <div className="relative">
      <input
        type="search"
        placeholder={placeholder}
        aria-label={label}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className={inputClassName}
      />
      {active && (
        <div className="absolute left-0 right-0 top-full z-popover mt-1 overflow-hidden rounded-xl border border-neutral-700 bg-neutral-900 shadow-xl">
          {shown.length === 0 ? (
            <p className="px-3 py-2.5 text-center text-xs text-neutral-500" aria-live="polite">
              {searching ? "Searching…" : failed ? "Couldn't search right now. Try again." : "No players found"}
            </p>
          ) : (
            shown.map((p) => {
              const tag = badge?.(p);
              const who = (
                <>
                  <Avatar name={p.display_name} url={p.avatar_url} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-white">
                      {p.display_name}
                      {tag && (
                        <Eyebrow as="span" size="xs" className="ml-1.5 text-emerald-400/60">
                          {tag}
                        </Eyebrow>
                      )}
                    </span>
                    {p.username && <span className="block truncate text-3xs text-neutral-500">@{p.username}</span>}
                  </span>
                </>
              );
              return onPick ? (
                <button
                  key={p.id}
                  onClick={() => {
                    onPick(p);
                    clear();
                  }}
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition hover:bg-neutral-800/60"
                >
                  {who}
                </button>
              ) : (
                <div key={p.id} className="flex items-center gap-2.5 px-3 py-2 hover:bg-neutral-800/50">
                  {who}
                  <span className="shrink-0">{action?.(p, clear)}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
