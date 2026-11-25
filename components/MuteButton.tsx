"use client";

import Icon from "@/components/Icon";
import { useState } from "react";
import { isMuted, toggleMute } from "@/lib/sounds";

/**
 * Small sound toggle button. Shows 🔊 or 🔇.
 * Can be placed anywhere — typically in the footer or settings.
 */
export default function MuteButton({ className = "" }: { className?: string }) {
  const [muted, setMuted] = useState(() => isMuted());

  return (
    <button
      onClick={() => setMuted(toggleMute())}
      className={`rounded-full border border-neutral-800 px-3 py-2 text-xs font-semibold text-neutral-400 transition hover:border-neutral-600 hover:text-neutral-300 ${className}`}
      title={muted ? "Unmute sounds" : "Mute sounds"}
      aria-label={muted ? "Unmute sounds" : "Mute sounds"}
    >
      <Icon name={muted ? "volume_off" : "volume_up"} />
    </button>
  );
}
