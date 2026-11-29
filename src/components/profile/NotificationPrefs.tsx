"use client";

import { useAuth } from "@/hooks/AuthContext";
import { useEmailNotifications } from "@/hooks/useEmailNotifications";

/**
 * Opt-in toggle for daily email notifications.
 * Reads/writes the `email_notifications` boolean on the profiles table.
 */
export default function NotificationPrefs() {
  const { user } = useAuth();
  const { enabled, saving, error, toggle } = useEmailNotifications(user?.id ?? null);

  if (!user || enabled === null) return null;

  return (
    <div className="flex items-center justify-between rounded-xl border border-neutral-800 bg-neutral-900/60 px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white">Daily email updates</p>
        <p className="text-[11px] text-neutral-500">
          Get notified about new daily themes and weekly challenge updates.
        </p>
        {error && <p className="text-[11px] text-red-400">Couldn&rsquo;t save: {error}</p>}
      </div>
      <button
        onClick={() => void toggle()}
        disabled={saving}
        className={`relative ml-3 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          enabled ? "bg-amber-500" : "bg-neutral-700"
        } ${saving ? "opacity-50" : ""}`}
        role="switch"
        aria-checked={enabled}
        aria-label="Daily email updates"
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
