"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import { useAuth } from "@/hooks/AuthContext";
import { GM_NAME_MAX } from "@/domain/account/gmName";

/**
 * Asks a new player to choose a GM name when the one made from their sign-in
 * name ("Clash Smith" → "clashs") belongs to another player, so they'd
 * otherwise be left without a username (AuthContext's takenName).
 */
export default function ChooseGmName() {
  const { takenName, dismissTakenName, setDisplayName } = useAuth();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!takenName) return null;

  async function save() {
    setSaving(true);
    const err = await setDisplayName(value);
    setSaving(false);
    setError(err);
  }

  return (
    <Modal labelledBy="choose-gm-name" onClose={dismissTakenName}>
      <div className="flex flex-col gap-3 rounded-2xl border border-neutral-800 bg-surface p-5">
        <h2 id="choose-gm-name" className="text-lg font-bold text-white">
          Choose your GM name
        </h2>
        <p className="text-sm text-neutral-300">
          Another player already has {takenName}. Pick the name other players will see you as.
        </p>
        <input
          autoFocus
          aria-label="GM name"
          value={value}
          maxLength={GM_NAME_MAX}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void save()}
          className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white focus:border-brand-500 focus:outline-none"
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex justify-end gap-3">
          <button onClick={dismissTakenName} className="text-sm text-neutral-400 hover:text-neutral-200">
            Later
          </button>
          <button
            onClick={() => void save()}
            disabled={saving}
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-bold text-neutral-950 hover:bg-brand-400 disabled:opacity-60"
          >
            Save
          </button>
        </div>
      </div>
    </Modal>
  );
}
