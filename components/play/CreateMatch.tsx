"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { CATEGORIES } from "@/lib/categories";
import { dailyTheme } from "@/lib/dailyThemes";
import { groupAction } from "@/lib/groupClient";
import { matchAction } from "@/lib/matchClient";
import { LIVE_BID_SECONDS } from "@/lib/pvp";

type Size = "duel" | "group";
type Pace = "async" | "live";

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string, string])[];
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">{label}</p>
      <div className={`grid gap-1.5 ${options.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
        {options.map(([v, title, hint]) => (
          <button
            key={v}
            onClick={() => onChange(v)}
            className={`rounded-xl border px-3 py-2 text-left transition ${
              value === v ? "border-amber-500 bg-amber-500/10" : "border-neutral-800 hover:border-neutral-700"
            }`}
          >
            <span className={`block text-sm font-bold ${value === v ? "text-amber-300" : "text-neutral-200"}`}>{title}</span>
            <span className="block text-[11px] leading-snug text-neutral-500">{hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * The one setup card for head-to-head: who's in (1v1 or a group), the pace
 * (async or live), and the player pool. Friends get a private link; Online
 * either drops you into an open game that fits or opens a public one.
 */
export default function CreateMatch({ audience }: { audience: "friends" | "online" }) {
  const router = useRouter();
  const { loading, user, signInWithGoogle } = useAuth();
  const [size, setSize] = useState<Size>("duel");
  const [groupSize, setGroupSize] = useState(4);
  const [pace, setPace] = useState<Pace>("async");
  const [listStyle, setListStyle] = useState<"sealed" | "rounds">("rounds");
  const [category, setCategory] = useState<string>(audience === "online" ? "any" : CATEGORIES[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return null;
  if (!user) {
    return (
      <div className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/40 px-5 py-6 text-center">
        <p className="text-sm text-neutral-400">
          {audience === "online" ? "Sign in to play people online." : "Sign in to challenge your friends."}
        </p>
        <button
          onClick={() => void signInWithGoogle()}
          className="mt-3 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-black transition hover:bg-amber-400"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const format = pace === "live" ? "live" : listStyle;
  const pool = category === "any" ? null : category;

  // All possible pools for "Any pool" randomization: 5 standard + today's daily
  const daily = dailyTheme();
  const allPoolIds = [...CATEGORIES.map((c) => c.id), daily.theme.id];

  async function run(kind: "create" | "quick") {
    setBusy(true);
    setError(null);
    const visibility = audience === "online" ? "public" : "private";
    const chosen = pool ?? allPoolIds[Math.floor(Math.random() * allPoolIds.length)];
    const result =
      size === "group"
        ? kind === "quick"
          ? await groupAction({ op: "quick", category: pool, size: groupSize, format })
          : await groupAction({ op: "create", category: chosen, size: groupSize, visibility, format })
        : kind === "quick"
          ? await matchAction({ op: "quick", category: pool, format })
          : await matchAction({ op: "create", category: chosen, format, visibility });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(`/${size === "group" ? "group" : "match"}/${result.data.id as string}`);
  }

  const paceHints = [
    ["async", "Async", `A day per move, like Words with Friends. Great for group chats`],
    ["live", "Live", `${size === "group" ? "Everyone" : "Both"} on now; ${LIVE_BID_SECONDS}s shot clock per player`],
  ] as const;

  return (
    <div className="flex w-full flex-col gap-4 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 text-left">
      <Choice
        label="Who's playing"
        value={size}
        onChange={setSize}
        options={[
          ["duel", "1 vs 1", "You against one GM"],
          ["group", "Group", "3-8 GMs, playoff bracket"],
        ]}
      />

      {size === "group" && (
        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">
            How many GMs &middot; pool of {groupSize * 5}
          </p>
          <div className="flex gap-1.5">
            {[3, 4, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                onClick={() => setGroupSize(n)}
                className={`h-9 flex-1 rounded-lg border font-mono text-sm font-bold transition ${
                  groupSize === n ? "border-amber-500 bg-amber-500/10 text-amber-300" : "border-neutral-800 text-neutral-500 hover:text-neutral-300"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      <Choice label="Pace" value={pace} onChange={setPace} options={paceHints} />

      {pace === "async" && (
        <Choice
          label="Bidding"
          value={listStyle}
          onChange={setListStyle}
          options={[
            ["rounds", "Round by round", "One player at a time; each is a surprise"],
            ["sealed", "Sealed list", "Bid on the whole pool in one turn; see every player up front"],
          ]}
        />
      )}

      <PoolPicker
        audience={audience}
        category={category}
        setCategory={setCategory}
        dailyThemeOption={{ id: daily.theme.id, name: `${daily.theme.emoji} ${daily.theme.name}` }}
      />

      {audience === "online" ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            onClick={() => void run("quick")}
            disabled={busy}
            className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 disabled:opacity-50 sm:flex-[2]"
          >
            {busy ? "Finding a game…" : "Quick match"}
          </button>
          <button
            onClick={() => void run("create")}
            disabled={busy}
            className="rounded-xl border border-neutral-700 bg-neutral-800 px-4 py-2.5 text-sm font-bold text-neutral-300 transition hover:bg-neutral-700 disabled:opacity-50 sm:flex-1"
          >
            Open a new game
          </button>
        </div>
      ) : (
        <button
          onClick={() => void run("create")}
          disabled={busy}
          className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create & get invite link"}
        </button>
      )}
      {audience === "online" && (
        <p className="-mt-2 text-center text-[11px] text-neutral-600">
          Quick match joins the oldest open game that fits, or opens one for you.
        </p>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

// --- Pool Picker ---
// Online: trimmed to core pools + daily featured
// Friends: all pools with "More pools" expander

const ONLINE_POOLS = ["hall-of-fame", "all-stars", "champions", "modern-day"];

function PoolPill({ name, active, onClick }: { id?: string; name: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
        active ? "border-amber-500 bg-amber-500/10 text-amber-300" : "border-neutral-800 text-neutral-500 hover:text-neutral-300"
      }`}
    >
      {name}
    </button>
  );
}

function PoolPicker({ audience, category, setCategory, dailyThemeOption }: {
  audience: "online" | "friends";
  category: string;
  setCategory: (c: string) => void;
  dailyThemeOption: { id: string; name: string };
}) {
  const [showMore, setShowMore] = useState(false);

  if (audience === "online") {
    const pools = [
      { id: "any", name: "Any pool" },
      ...CATEGORIES.filter((c) => ONLINE_POOLS.includes(c.id)),
      dailyThemeOption,
    ];
    return (
      <div>
        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">Player pool</p>
        <div className="flex flex-wrap gap-1.5">
          {pools.map((c) => (
            <PoolPill key={c.id} id={c.id} name={c.name} active={category === c.id} onClick={() => setCategory(c.id)} />
          ))}
        </div>
      </div>
    );
  }

  // Friends: daily at top, core pools, then "More pools" expander for the rest
  const primaryPools = CATEGORIES.filter((c) => ONLINE_POOLS.includes(c.id));
  const morePools = CATEGORIES.filter((c) => !ONLINE_POOLS.includes(c.id));

  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">Player pool</p>
      <div className="flex flex-wrap gap-1.5">
        <PoolPill id={dailyThemeOption.id} name={dailyThemeOption.name} active={category === dailyThemeOption.id} onClick={() => setCategory(dailyThemeOption.id)} />
        {primaryPools.map((c) => (
          <PoolPill key={c.id} id={c.id} name={c.name} active={category === c.id} onClick={() => setCategory(c.id)} />
        ))}
        {showMore ? (
          <>
            {morePools.map((c) => (
              <PoolPill key={c.id} id={c.id} name={c.name} active={category === c.id} onClick={() => setCategory(c.id)} />
            ))}
            <button
              onClick={() => setShowMore(false)}
              className="rounded-full border border-neutral-800 px-3 py-1 text-xs font-semibold text-neutral-600 transition hover:text-neutral-400"
            >
              Less
            </button>
          </>
        ) : (
          <button
            onClick={() => setShowMore(true)}
            className="rounded-full border border-neutral-800 px-3 py-1 text-xs font-semibold text-neutral-600 transition hover:text-neutral-400"
          >
            More pools…
          </button>
        )}
      </div>
    </div>
  );
}
