"use client";

import { trackShare } from "@/lib/track";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

/**
 * Compact username editor: shows current username as a shareable link,
 * with an inline edit mode.
 */
export default function UsernameEditor() {
  const { user } = useAuth();
  const [username, setUsername] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!supabase || !user) return;
    const { data } = await supabase.from("profiles").select("username").eq("id", user.id).single();
    if (data?.username) setUsername(data.username);
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  async function handleSave() {
    if (!supabase || !draft.trim()) return;
    setSaving(true);
    setError(null);
    const { data } = await supabase.rpc("change_username", { new_username: draft.trim() });
    const result = data as { ok?: boolean; username?: string; error?: string } | null;
    if (result?.ok) {
      setUsername(result.username!);
      setEditing(false);
    } else {
      setError(result?.error ?? "Something went wrong");
    }
    setSaving(false);
  }

  function handleCopy() {
    if (!username) return;
    void navigator.clipboard.writeText(`courtsidegm.com/u/${username}`);
    trackShare("profile");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (!user) return null;

  if (editing) {
    return (
      <div className="flex w-full flex-col gap-1.5">
        <p className="text-[11px] font-semibold text-neutral-500">Username</p>
        <div className="flex items-center gap-2">
          <span className="text-sm text-neutral-600">courtsidegm.com/u/</span>
          <input
            type="text"
            value={draft}
            onChange={(e) => { setDraft(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "")); setError(null); }}
            placeholder="username"
            maxLength={20}
            className="flex-1 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-sm text-white outline-none focus:border-amber-500/50"
            autoFocus
          />
          <button
            onClick={() => void handleSave()}
            disabled={saving || draft.trim().length < 3}
            className="rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-black transition hover:bg-amber-400 disabled:opacity-50"
          >
            {saving ? "…" : "Save"}
          </button>
          <button onClick={() => { setEditing(false); setError(null); }} className="text-xs text-neutral-500 hover:text-neutral-300">
            Cancel
          </button>
        </div>
        {error && <p className="text-[11px] text-red-400">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {username ? (
        <>
          <button onClick={handleCopy} className="text-sm text-neutral-400 hover:text-amber-400 transition" title="Copy profile link">
            courtsidegm.com/u/<span className="font-bold text-white">{username}</span>
          </button>
          {copied && <span className="text-[10px] text-emerald-400">Copied!</span>}
          <button onClick={() => { setDraft(username); setEditing(true); }} className="text-[10px] text-neutral-600 hover:text-neutral-400">
            edit
          </button>
        </>
      ) : (
        <button
          onClick={() => { setDraft(""); setEditing(true); }}
          className="text-xs text-amber-400 hover:text-amber-300"
        >
          Set a username for a shareable profile link
        </button>
      )}
    </div>
  );
}
