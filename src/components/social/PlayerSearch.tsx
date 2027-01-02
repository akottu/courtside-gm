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
  inputClassName = "w-full rounded-xl border border-line bg-panel/60 px-3 py-2 text-[16px] text-ink placeholder-ink-faint outline-none focus:border-accent-line/50",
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
        <div className="absolute left-0 right-0 top-full z-popover mt-1 overflow-hidden rounded-xl border border-line-strong bg-panel shadow-xl">
          {shown.length === 0 ? (
            <p className="px-3 py-2.5 text-center text-xs text-ink-faint" aria-live="polite">
              {searching ? "Searching…" : failed ? "Couldn't search right now. Try again." : "No players found"}
            </p>
          ) : (
            shown.map((p) => {
              const tag = badge?.(p);
              const who = (
                <>
                  <Avatar name={p.display_name} url={p.avatar_url} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {p.display_name}
                      {tag && (
                        <Eyebrow as="span" size="xs" className="ml-1.5 text-emerald-400/60">
                          {tag}
                        </Eyebrow>
                      )}
                    </span>
                    {p.username && <span className="block truncate text-3xs text-ink-faint">@{p.username}</span>}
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
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition hover:bg-panel-raised/60"
                >
                  {who}
                </button>
              ) : (
                <div key={p.id} className="flex items-center gap-2.5 px-3 py-2 hover:bg-panel-raised/50">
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
