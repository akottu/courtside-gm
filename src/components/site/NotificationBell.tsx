"use client";

import { withoutEmoji } from "@/domain/site/plainText";
import { EmojiIcon } from "@/components/ui/Icon";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useNotifications, type Notification } from "@/hooks/useNotifications";

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

const ICONS: Record<string, string> = {
  match_invite: "⚔️",
  your_turn: "🏀",
  challenge_available: "🏆",
  friend_request: "🤝",
  match_complete: "🎉",
  group_invite: "👥",
};

function NotifRow({ n, onRead }: { n: Notification; onRead: () => void }) {
  const icon = ICONS[n.type] ?? "🔔";

  const inner = (
    <div
      className={`flex items-start gap-2.5 px-3 py-2.5 transition ${
        n.read ? "opacity-60" : "bg-brand-500/5"
      } hover:bg-neutral-800/60`}
    >
      <EmojiIcon emoji={icon} className="mt-0.5 text-base leading-none text-brand-400" />
      <div className="min-w-0 flex-1">
        <p className={`text-xs leading-snug ${n.read ? "text-neutral-400" : "text-white font-semibold"}`}>
          {withoutEmoji(n.title)}
        </p>
        {n.body && <p className="mt-0.5 text-3xs leading-snug text-neutral-500">{withoutEmoji(n.body)}</p>}
        <p className="mt-0.5 text-3xs text-neutral-600">{timeAgo(n.created_at)}</p>
      </div>
      {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-400" />}
    </div>
  );

  // Only same-site paths: never "//host", "javascript:" or other schemes.
  if (n.link && /^\/(?!\/)/.test(n.link)) {
    return (
      <Link href={n.link} onClick={onRead} className="block">
        {inner}
      </Link>
    );
  }
  return (
    <button onClick={onRead} className="block w-full text-left">
      {inner}
    </button>
  );
}

export default function NotificationBell() {
  const { notifications, unread, markRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ""}`}
        className="relative flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-neutral-800"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-neutral-400"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-3xs font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 shadow-xl">
          <div className="flex items-center justify-between border-b border-neutral-800 px-3 py-2">
            <p className="text-xs font-bold text-neutral-300">Notifications</p>
            {unread > 0 && (
              <button
                onClick={() => void markRead()}
                className="text-3xs font-semibold text-brand-400 hover:text-brand-300 transition"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-neutral-600">No notifications yet</p>
            ) : (
              notifications.map((n) => (
                <NotifRow
                  key={n.id}
                  n={n}
                  onRead={() => {
                    if (!n.read) void markRead(n.id);
                    setOpen(false);
                  }}
                />
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
