"use client";

import Icon from "@/components/ui/Icon";
import { useEffect, useState } from "react";
import IconAction from "@/components/kit/IconAction";
import { DEV_NOTES_SEEN_KEY, LATEST_DEV_NOTE_ID } from "@/content/devNotes";

/** Home page link to Dev Notes: its icon alone, like the ones beside it, with a dot until the latest week is read. */
export default function DevNotesLink() {
  const [unread, setUnread] = useState(false);
  useEffect(() => {
    try {
      setUnread(localStorage.getItem(DEV_NOTES_SEEN_KEY) !== LATEST_DEV_NOTE_ID);
    } catch {
      /* storage unavailable */
    }
  }, []);
  return (
    <IconAction label="Dev Notes" href="/dev-notes">
      <Icon name="edit_note" />
      {unread && (
        <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent-fill-bright ring-2 ring-neutral-950">
          <span className="sr-only">New update</span>
        </span>
      )}
    </IconAction>
  );
}
