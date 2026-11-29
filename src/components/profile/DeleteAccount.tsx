"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/AuthContext";
import { getAccessToken } from "@/data/getAccessToken";

/**
 * Delete my account: everything tied to it goes (games, ratings, coins,
 * Franchise team, chat, friends). Confirmed in the page by typing DELETE.
 */
export default function DeleteAccount() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const token = await getAccessToken();
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { authorization: `Bearer ${token ?? ""}` },
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Couldn't delete the account.");
      await signOut();
      // A full reload on purpose: nothing from the deleted account stays in memory.
      window.location.href = "/?deleted=1";
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      {!open ? (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Delete account</p>
            <p className="text-[11px] text-neutral-500">
              Removes your games, ratings, coins and everything else for good.
            </p>
          </div>
          <button
            onClick={() => setOpen(true)}
            className="min-h-9 shrink-0 rounded-lg border border-red-500/40 px-3 text-xs font-bold text-red-300 transition hover:bg-red-500/10"
          >
            Delete…
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <p className="text-sm font-semibold text-white">Delete your account for good?</p>
          <p className="text-xs text-neutral-400">
            Your profile, every game, your ratings, coins, unlocked pools, Franchise team, friends and messages are
            deleted. This can&apos;t be undone. Type <span className="font-mono font-bold text-white">DELETE</span> to
            confirm.
          </p>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            aria-label="Type DELETE to confirm"
            autoComplete="off"
            className="min-h-10 rounded-lg border border-neutral-700 bg-neutral-950 px-3 font-mono text-sm text-white"
          />
          <div className="flex gap-2">
            <button
              onClick={() => void remove()}
              disabled={typed.trim() !== "DELETE" || busy}
              className="min-h-10 flex-1 rounded-lg bg-red-500 text-sm font-bold text-white transition hover:bg-red-400 disabled:opacity-40"
            >
              {busy ? "Deleting…" : "Delete my account"}
            </button>
            <button
              onClick={() => {
                setOpen(false);
                setTyped("");
                setError(null);
              }}
              disabled={busy}
              className="min-h-10 rounded-lg border border-neutral-700 px-4 text-sm font-semibold text-neutral-300"
            >
              Cancel
            </button>
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      )}
    </div>
  );
}
