"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/AuthContext";
import { GM_NAME_MAX } from "@/domain/account/gmName";

/** "You appear as Anish K." with an inline rename: the name strangers and friends see. */
export default function GmName({ prompt = "You appear as" }: { prompt?: string }) {
  const { user, displayName, setDisplayName } = useAuth();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!user) return null;

  async function save() {
    setSaving(true);
    const err = await setDisplayName(value);
    setSaving(false);
    if (err) setError(err);
    else {
      setEditing(false);
      setError(null);
    }
  }

  return (
    <div className="text-center text-sm text-neutral-500">
      {editing ? (
        <span className="inline-flex items-center gap-2">
          <input
            autoFocus
            aria-label="GM name"
            value={value}
            maxLength={GM_NAME_MAX}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void save()}
            className="w-40 rounded-lg border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-white focus:border-brand-500 focus:outline-none"
          />
          <button onClick={() => void save()} disabled={saving} className="font-semibold text-brand-400">
            Save
          </button>
          <button onClick={() => setEditing(false)} className="text-neutral-500">
            Cancel
          </button>
        </span>
      ) : (
        <>
          {prompt} <span className="font-username text-base text-neutral-100">{displayName}</span> &middot;{" "}
          <button
            onClick={() => {
              setValue(displayName ?? "");
              setEditing(true);
            }}
            className="font-semibold text-brand-400 hover:text-brand-300"
          >
            change
          </button>
        </>
      )}
      {error && <p className="mt-1 text-red-400">{error}</p>}
    </div>
  );
}
