"use client";

import { useEffect } from "react";
import { DEV_NOTES_SEEN_KEY, LATEST_DEV_NOTE_ID } from "@/content/devNotes";

/** Opening Dev Notes clears the unread dot on the home page's button. */
export default function MarkDevNotesSeen() {
  useEffect(() => {
    try {
      localStorage.setItem(DEV_NOTES_SEEN_KEY, LATEST_DEV_NOTE_ID);
    } catch {
      /* storage unavailable */
    }
  }, []);
  return null;
}
