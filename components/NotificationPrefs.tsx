"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

/**
 * Opt-in toggle for daily email notifications.
 * Reads/writes the `email_notifications` boolean on the profiles table.
 */
export default function NotificationPrefs() {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load current preference
  useEffect(() => {
    if (!supabase || !user) return;
    void supabase
      .from("profiles")
      .select("email_notifications")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data && typeof data.email_notifications === "boolean") {
          setEnabled(data.email_notifications);
        }
        setLoaded(true);
      });
  }, [user]);

  const toggle = useCallback(async () => {
    if (!supabase || !user || saving) return;
    const next = !enabled;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ email_notifications: next })
      .eq("id", user.id);
    if (!error) setEnabled(next);
    setSaving(false);
  }, [user, enabled, saving]);

  if (!user || !loaded) return null;

  return (
    <div className="flex items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white">Daily email updates</p>
        <p className="text-[11px] text-neutral-500">
          Get notified about new daily themes and weekly challenge updates.
        </p>
      </div>
      <button
        onClick={() => void toggle()}
        disabled={saving}
        className={`relative ml-3 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          enabled ? "bg-amber-500" : "bg-neutral-700"
        } ${saving ? "opacity-50" : ""}`}
        role="switch"
        aria-checked={enabled}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
            enabled ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
}
