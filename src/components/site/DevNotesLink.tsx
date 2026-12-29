"use client";

import Icon from "@/components/ui/Icon";
import { useEffect, useState } from "react";
import Link from "next/link";
import { DEV_NOTES_SEEN_KEY, LATEST_DEV_NOTE_ID } from "@/content/devNotes";

/** Home page button to Dev Notes, with a dot until the latest week is read. */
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
    <Link
      href="/dev-notes"
      className="relative flex items-center gap-2 rounded-full border border-neutral-800 px-4 py-2 font-tab text-xs font-semibold text-neutral-400 transition hover:border-brand-500 hover:text-brand-400"
    >
      <Icon name="edit_note" />
      Dev Notes
      {unread && (
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-brand-400 ring-2 ring-neutral-950">
          <span className="sr-only">New update</span>
        </span>
      )}
    </Link>
  );
}
