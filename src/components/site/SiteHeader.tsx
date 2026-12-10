"use client";

import Icon from "@/components/ui/Icon";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { shopHref } from "@/domain/progression/shop";
import { useAuth } from "@/hooks/AuthContext";
import { useCoins } from "@/hooks/useCoins";
import Avatar from "@/components/ui/Avatar";
import NotificationBell from "./NotificationBell";

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84a10.13 10.13 0 0 1-4.4 6.65v5.52h7.11c4.16-3.83 6.57-9.47 6.57-16.18Z"
      />
      <path
        fill="#34A853"
        d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7A22 22 0 0 0 24 46Z"
      />
      <path
        fill="#FBBC05"
        d="M11.69 28.18A13.2 13.2 0 0 1 11 24c0-1.45.25-2.86.69-4.18v-5.7H4.34A22 22 0 0 0 2 24c0 3.55.85 6.91 2.34 9.88l7.35-5.7Z"
      />
      <path
        fill="#EA4335"
        d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07Z"
      />
    </svg>
  );
}

/**
 * Avatar button that opens a small dropdown with Profile, your public page and Sign out, so the
 * header stays one line on phones. Closes on outside click, Escape, or
 * picking an item.
 */
function AccountMenu({
  displayName,
  avatarUrl,
  username,
  onSignOut,
}: {
  displayName: string | null | undefined;
  avatarUrl: string | null | undefined;
  /** Their public page's address (/u/<username>), once they have one. */
  username: string | null | undefined;
  onSignOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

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
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        title={displayName ?? undefined}
        className="flex items-center gap-2 rounded-full transition hover:opacity-90"
      >
        <Avatar name={displayName ?? null} url={avatarUrl ?? null} size={32} />
        <span className="hidden max-w-[14ch] truncate text-sm font-semibold text-neutral-200 sm:inline">
          {displayName}
        </span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-40 overflow-hidden rounded-xl border border-neutral-800 bg-neutral-950 py-1 shadow-xl"
        >
          <Link
            href="/profile"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 text-sm font-semibold text-neutral-200 transition hover:bg-neutral-900 hover:text-brand-400"
          >
            Profile
          </Link>
          {username && (
            <Link
              href={`/u/${username}`}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block px-3 py-2 text-sm font-semibold text-neutral-200 transition hover:bg-neutral-900 hover:text-brand-400"
            >
              View my profile
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="block w-full px-3 py-2 text-left text-sm font-semibold text-neutral-400 transition hover:bg-neutral-900 hover:text-neutral-100"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Slim top bar carrying the auth cluster and the profile link. Renders
 * nothing at all when Supabase isn't configured — the CPU game is fully
 * playable without it, so there's no sign-in affordance to show.
 */
export default function SiteHeader() {
  const { enabled, loading, user, profile, displayName, avatarUrl, signInWithGoogle, signOut, error } = useAuth();
  const { coins, loading: coinsLoading } = useCoins();

  if (!enabled) return null;

  return (
    <header className="sticky top-0 z-header border-b border-neutral-900 bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="text-[17px] font-bold tracking-tight text-neutral-200 transition hover:text-brand-400"
        >
          Courtside GM
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {loading ? (
            <span className="h-8 w-24 animate-pulse rounded-full bg-neutral-900" />
          ) : user ? (
            <>
              {/* Last known balance shows while the real one loads. */}
              {(!coinsLoading || coins > 0) && (
                <Link
                  href={shopHref()}
                  title="Coins"
                  aria-label={`${coins.toLocaleString()} coins: open the Shop`}
                  className="flex items-center gap-1.5 rounded-full bg-brand-selected px-3 py-1.5 font-mono text-sm font-bold text-brand-400"
                >
                  <Icon name="toll" /> {coins.toLocaleString()}
                </Link>
              )}
              <NotificationBell />
              <AccountMenu
                displayName={displayName}
                avatarUrl={avatarUrl}
                username={profile?.username}
                onSignOut={() => void signOut()}
              />
            </>
          ) : (
            <button
              onClick={() => void signInWithGoogle()}
              className="flex items-center gap-2 rounded-full border border-neutral-700 bg-white px-3.5 py-1.5 text-xs font-bold text-neutral-900 transition hover:bg-neutral-200 active:scale-[0.98]"
            >
              <GoogleMark />
              Sign in with Google
            </button>
          )}
        </div>
      </div>
      {error && (
        <p className="mx-auto max-w-[1120px] px-4 pb-2 text-2xs text-red-400 sm:px-6" role="status">
          {error}
        </p>
      )}
    </header>
  );
}
