"use client";

import Icon from "@/components/ui/Icon";
import { useEffect, useState } from "react";
import Link from "next/link";
import { DEV_NOTES_SEEN_KEY, LATEST_DEV_NOTE_ID } from "@/content/devNotes";

/** Home page button to Dev Notes: its icon alone, a round button like the ones beside it, with a dot until the latest
 * week is read. */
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
      title="Dev Notes"
      aria-label="Dev Notes"
      className="relative rounded-full border border-neutral-800 px-3 py-2 text-xs text-neutral-400 transition hover:border-brand-500 hover:text-brand-400"
    >
      <Icon name="edit_note" />
      {unread && (
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-brand-400 ring-2 ring-neutral-950">
          <span className="sr-only">New update</span>
        </span>
      )}
    </Link>
  );
}
