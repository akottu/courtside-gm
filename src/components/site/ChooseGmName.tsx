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
      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 id="choose-gm-name" className="text-lg font-bold text-ink">
          Choose your GM name
        </h2>
        <p className="text-sm text-ink-body">
          Another player already has {takenName}. Pick the name other players will see you as.
        </p>
        <input
          autoFocus
          aria-label="GM name"
          value={value}
          maxLength={GM_NAME_MAX}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void save()}
          className="rounded-lg border border-line-strong bg-panel-deep px-3 py-2 text-sm text-ink focus:border-accent-line focus:outline-none"
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <div className="flex justify-end gap-3">
          <button onClick={dismissTakenName} className="text-sm text-ink-muted hover:text-ink-soft">
            Later
          </button>
          <button
            onClick={() => void save()}
            disabled={saving}
            className="rounded-lg bg-accent-fill px-4 py-2 text-sm font-bold text-neutral-950 hover:bg-accent-fill-bright disabled:opacity-60"
          >
            Save
          </button>
        </div>
      </div>
    </Modal>
  );
}
