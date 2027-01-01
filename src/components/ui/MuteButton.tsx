"use client";

import Icon from "./Icon";
import { useState } from "react";
import IconAction from "@/components/kit/IconAction";
import { isMuted, toggleMute } from "./sounds";

/** The sound toggle: the speaker icon, crossed out when muted. */
export default function MuteButton() {
  const [muted, setMuted] = useState(() => isMuted());
  return (
    <IconAction label={muted ? "Unmute sounds" : "Mute sounds"} onClick={() => setMuted(toggleMute())}>
      <Icon name={muted ? "volume_off" : "volume_up"} />
    </IconAction>
  );
}
