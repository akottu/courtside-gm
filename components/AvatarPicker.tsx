"use client";

import { useMemo, useState } from "react";
import Avatar from "@/components/Avatar";
import PlayerSilhouette from "@/components/PlayerSilhouette";
import { useAuth } from "@/lib/AuthContext";
import { AVATAR_PLAYERS, jerseyAvatarPlayer, jerseyAvatarValue, NO_AVATAR } from "@/lib/jerseyAvatar";

/** "Change picture": wear a legend's jersey, or go back to your photo or initials. */
export default function AvatarPicker() {
  const { user, displayName, avatarUrl, providerAvatarUrl, setAvatar } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return AVATAR_PLAYERS;
    return AVATAR_PLAYERS.filter((p) => p.name.toLowerCase().includes(q) || p.teams[0]?.toLowerCase().includes(q));
  }, [query]);

  if (!user) return null;
  const current = jerseyAvatarPlayer(avatarUrl);

  async function choose(value: string) {
    setSaving(value);
    const err = await setAvatar(value);
    setSaving(null);
    setError(err);
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="text-xs font-semibold text-amber-400 hover:text-amber-300">
        Change picture
      </button>
    );
  }

  const tile = (selected: boolean) =>
    `flex flex-col items-center gap-1 rounded-xl border p-1.5 transition disabled:opacity-50 ${
      selected ? "border-amber-500 bg-amber-500/10" : "border-neutral-800 bg-neutral-900/60 hover:border-neutral-600"
    }`;

  return (
    <section className="w-full rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold uppercase tracking-widest text-amber-400">Pick your jersey</h2>
        <button onClick={() => setOpen(false)} className="text-xs font-semibold text-neutral-500 hover:text-neutral-300">
          Done
        </button>
      </div>
      <p className="mt-1 text-xs text-neutral-500">Wear a Hall of Famer&rsquo;s iconic jersey. It shows next to your name everywhere.</p>

      <div className="mt-3 flex flex-wrap gap-2">
        {providerAvatarUrl && (
          <button
            className={`${tile(avatarUrl === providerAvatarUrl)} flex-row px-3`}
            disabled={saving !== null}
            onClick={() => void choose(providerAvatarUrl)}
          >
            <Avatar name={displayName} url={providerAvatarUrl} size={24} />
            <span className="text-xs text-neutral-300">My photo</span>
          </button>
        )}
        <button className={`${tile(avatarUrl === NO_AVATAR)} flex-row px-3`} disabled={saving !== null} onClick={() => void choose(NO_AVATAR)}>
          <Avatar name={displayName} url={NO_AVATAR} size={24} />
          <span className="text-xs text-neutral-300">Initials</span>
        </button>
      </div>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search players or teams"
        className="mt-3 w-full rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white placeholder:text-neutral-600 focus:border-amber-500 focus:outline-none"
      />
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}

      <div className="mt-3 grid max-h-80 grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6">
        {shown.map((p) => {
          const value = jerseyAvatarValue(p);
          return (
            <button
              key={p.id}
              className={tile(current?.id === p.id)}
              disabled={saving !== null}
              onClick={() => void choose(value)}
              title={`${p.name} · ${p.teams[0]} #${p.number}`}
            >
              <PlayerSilhouette teams={p.teams} number={p.number} name={p.name} className="h-12 w-12" />
              <span className="w-full truncate text-center text-[10px] text-neutral-400">{p.name.split(" ").slice(-1)[0]}</span>
            </button>
          );
        })}
        {shown.length === 0 && <p className="col-span-full py-4 text-center text-xs text-neutral-600">No legends match that.</p>}
      </div>
    </section>
  );
}
