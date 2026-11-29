"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchEmailNotifications, saveEmailNotifications } from "@/data/profiles";
import { supabase } from "@/data/supabase";
import { useAsync } from "./useAsync";

/** The signed-in player's daily-email setting: null until it loads; `toggle` saves the change. */
export function useEmailNotifications(userId: string | null) {
  const loaded = useAsync(
    async () => (supabase && userId ? fetchEmailNotifications(supabase, userId) : null),
    [userId],
  );
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The saved value, once it arrives; after that `toggle` keeps `enabled` in step.
  const saved = loaded.status === "done" ? loaded.data : null;
  useEffect(() => {
    setEnabled(saved);
  }, [saved]);

  const toggle = useCallback(async () => {
    if (!supabase || !userId || saving || enabled === null) return;
    setSaving(true);
    setError(null);
    try {
      await saveEmailNotifications(supabase, userId, !enabled);
      setEnabled(!enabled);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save that.");
    } finally {
      setSaving(false);
    }
  }, [userId, saving, enabled]);

  return { enabled, saving, error, toggle };
}
