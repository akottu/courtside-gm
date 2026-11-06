"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { CATEGORIES } from "@/lib/categories";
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
  const [hostOnly, setHostOnly] = useState(false);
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
  // Running a draft without playing in it: private sealed-list groups only.
  const canHostOnly = audience === "friends" && size === "group" && format === "sealed";

  async function run(kind: "create" | "quick") {
    setBusy(true);
    setError(null);
    const visibility = audience === "online" ? "public" : "private";
    const chosen = pool ?? CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)].id;
    const result =
      size === "group"
        ? kind === "quick"
          ? await groupAction({ op: "quick", category: pool, size: groupSize, format })
          : await groupAction({
              op: "create",
              category: chosen,
              size: groupSize,
              visibility,
              format,
              ...(canHostOnly && hostOnly ? { hostPlays: false } : {}),
            })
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

      <div>
        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-neutral-500">Player pool</p>
        <div className="flex flex-wrap gap-1.5">
          {[...(audience === "online" ? [{ id: "any", name: "Any pool" }] : []), ...CATEGORIES].map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                category === c.id ? "border-amber-500 bg-amber-500/10 text-amber-300" : "border-neutral-800 text-neutral-500 hover:text-neutral-300"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {canHostOnly && (
        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-neutral-800 px-3 py-2.5">
          <input
            type="checkbox"
            checked={hostOnly}
            onChange={(e) => setHostOnly(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-amber-500"
          />
          <span>
            <span className="block text-sm font-bold text-neutral-200">I&rsquo;m just hosting</span>
            <span className="block text-[11px] leading-snug text-neutral-500">
              Don&rsquo;t take a seat. You can remove GMs from the lobby, start it when you&rsquo;re ready, and set the deadline.
            </span>
          </span>
        </label>
      )}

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
