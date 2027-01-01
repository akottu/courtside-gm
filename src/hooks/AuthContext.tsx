"use client";

import { buildStyle } from "@/domain/progression/cosmetics";
import { kitForId } from "@/domain/progression/practiceKits";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { GM_NAME_MAX, GM_NAME_MIN, shortName } from "@/domain/account/gmName";
import { isSupabaseConfigured, supabase } from "@/data/supabase";
import { fetchMyProfile, forgetMyProfile } from "@/data/myProfile";
import { claimStoredReferral, rememberReferralParam } from "@/data/referral";

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  username: string | null;
  created_at: string;
  /** The nickname the AI gave them ("The Creator"), once it has. */
  gm_title?: string | null;
}

interface AuthContextValue {
  /** False when Supabase isn't configured — every auth affordance hides. */
  enabled: boolean;
  /** True until the initial session lookup settles. */
  loading: boolean;
  user: User | null;
  profile: Profile | null;
  /** Best available name/avatar: the profile row, else Google metadata. */
  displayName: string | null;
  avatarUrl: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Renames the signed-in player (their GM name). Resolves to an error message, or null. */
  setDisplayName: (name: string) => Promise<string | null>;
  /** Sets the look (profiles.avatar_url, src/domain/progression/cosmetics). Resolves to an error, or null. */
  setAvatar: (value: string) => Promise<string | null>;
  /**
   * The short GM name a new player was given that another player already has
   * (so they have no username yet): they're asked to choose one. Null otherwise.
   */
  takenName: string | null;
  /** "Later": stop asking until the next visit. */
  dismissTakenName: () => void;
  error: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function nameFromUser(user: User): string {
  const meta = user.user_metadata ?? {};
  const candidates = [meta.full_name, meta.name, meta.user_name, user.email?.split("@")[0]];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return "GM";
}

/** A new account's look: a practice kit in every slot (the signup trigger draws one at random). */
const newAccountLook = (user: User): string => buildStyle({ avatar: null, kit: kitForId(user.id) })!;

/** Retries of the profile load after a network failure (1 s, 2 s, 4 s apart). */
const PROFILE_RETRIES = 3;
/** Shown instead of the browser's own wording ("TypeError: Load failed", "Failed to fetch"). */
const OFFLINE_MESSAGE = "Couldn't reach Courtside GM. Check your connection and reload.";
/** A request that never got an answer (no network, a phone waking the page), in any browser's words. */
const isNetworkError = (message: string) =>
  /load failed|failed to fetch|networkerror|network request failed/i.test(message);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [takenName, setTakenName] = useState<string | null>(null);
  // Profiles are normally created by the on_auth_user_created trigger; this
  // guard keeps the client-side backfill below to one attempt per user.
  const backfilledFor = useRef<string | null>(null);

  const loadProfile = useCallback(async (current: User) => {
    if (!supabase) return;

    // Others see only a profile's public columns; the player's whole row comes from get_my_profile().
    // A phone waking a page often drops the first request ("Load failed"): try again before saying so.
    let { data, error: selectError } = await fetchMyProfile(supabase, current.id);
    for (let attempt = 1; attempt <= PROFILE_RETRIES && selectError && isNetworkError(selectError.message); attempt++) {
      await new Promise((r) => setTimeout(r, 1000 * 2 ** (attempt - 1)));
      ({ data, error: selectError } = await fetchMyProfile(supabase, current.id, { fresh: true }));
    }

    if (data) {
      setError(null);
      const p = data as unknown as Profile;
      // The DB trigger uses the full Google name ("Daniel G.") — fix it up
      // to the short GM name format if no username has been set yet.
      if (!p.username && supabase && backfilledFor.current !== current.id) {
        backfilledFor.current = current.id;
        const gmName = shortName(nameFromUser(current));
        const { error: upErr } = await supabase
          .from("profiles")
          .update({ display_name: gmName, username: gmName })
          .eq("id", current.id);
        if (!upErr) {
          p.display_name = gmName;
          p.username = gmName;
        } else if (upErr.code === "23505") {
          // Another player has that username: ask this one to choose a name.
          setTakenName(gmName);
        } else {
          setError(upErr.message);
        }
      }
      setProfile(p);
      return;
    }
    if (selectError) {
      setError(isNetworkError(selectError.message) ? OFFLINE_MESSAGE : selectError.message);
      return;
    }

    // No profile row: the signup trigger either hasn't been installed or
    // didn't run. Insert it from the OAuth metadata so saving games (which
    // references profiles) still works.
    if (backfilledFor.current === current.id) return;
    backfilledFor.current = current.id;

    const gmName = shortName(nameFromUser(current));
    const { data: inserted, error: insertError } = await supabase
      .from("profiles")
      .insert({
        id: current.id,
        display_name: gmName,
        avatar_url: newAccountLook(current),
        username: gmName,
      })
      .select()
      .maybeSingle();

    if (inserted) setProfile(inserted as Profile);
    else if (insertError) setError(insertError.message);
  }, []);

  useEffect(() => {
    // Before anything else: an invite link's ?ref= is gone after the Google sign-in round trip.
    rememberReferralParam();
    if (!supabase) return;
    let active = true;

    // Supabase announces the session again whenever the tab comes back into view (and on each token
    // refresh). For the same player that changes nothing: keeping the same user object stops every part of
    // the page that depends on it from loading again.
    let appliedFor: string | null | undefined;
    const applySession = (session: Session | null) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setLoading(false);
      if (appliedFor !== undefined && (nextUser?.id ?? null) === appliedFor) return;
      appliedFor = nextUser?.id ?? null;
      setUser(nextUser);
      if (nextUser) {
        void loadProfile(nextUser);
        // An invite link followed before signing in (src/data/referral). Fails quietly:
        // the code stays stored and is tried again on the next visit.
        void claimStoredReferral().catch(() => {});
      } else {
        setProfile(null);
        forgetMyProfile();
        backfilledFor.current = null;
      }
    };

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const session = data.session;
        // If the session exists but the token is expired, force a refresh
        if (session?.expires_at && session.expires_at * 1000 < Date.now()) {
          const { data: refreshed } = await supabase!.auth.refreshSession();
          applySession(refreshed.session);
        } else {
          applySession(session);
        }
      })
      .catch((e: unknown) => {
        if (!active) return;
        setError(e instanceof Error && !isNetworkError(e.message) ? e.message : OFFLINE_MESSAGE);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => applySession(session));

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return;
    setError(null);
    // Inside another site's frame (the itch.io page), Google refuses to show its
    // sign-in, so open the game in its own tab and sign in there.
    if (window.self !== window.top) {
      window.open(window.location.href, "_blank", "noopener");
      return;
    }
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      // Back to the site root: Supabase only needs the project's Site URL in
      // its redirect allowlist, with no per-path entries to configure.
      options: { redirectTo: window.location.origin },
    });
    if (signInError) setError(signInError.message);
  }, []);

  const setDisplayName = useCallback(
    async (name: string): Promise<string | null> => {
      if (!supabase || !user) return "Sign in first.";
      const clean = name.trim().replace(/\s+/g, " ");
      if (clean.length < GM_NAME_MIN || clean.length > GM_NAME_MAX)
        return `Pick a name between ${GM_NAME_MIN} and ${GM_NAME_MAX} characters.`;
      // Derive username from display name
      let username = clean.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (username.length < 3) username = username + "gm";
      // Try to update with derived username
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ display_name: clean, username })
        .eq("id", user.id);
      if (updateError?.code === "23505") {
        // Username taken — tell the user
        return `${username} already exists! Please try a different username :)`;
      }
      if (updateError) return updateError.message;
      setProfile((p) => (p ? { ...p, display_name: clean, username } : p));
      setTakenName(null);
      return null;
    },
    [user],
  );

  const setAvatar = useCallback(
    async (value: string): Promise<string | null> => {
      if (!supabase || !user) return "Sign in first.";
      if (value.length > 500) return "That picture link is too long.";
      const { error: updateError } = await supabase.from("profiles").update({ avatar_url: value }).eq("id", user.id);
      if (updateError) return updateError.message;
      setProfile((p) => (p ? { ...p, avatar_url: value } : p));
      return null;
    },
    [user],
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    setError(null);
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        enabled: isSupabaseConfigured,
        loading,
        user,
        profile,
        displayName: profile?.display_name ?? (user ? nameFromUser(user) : null),
        avatarUrl: profile?.avatar_url ?? (user ? newAccountLook(user) : null),
        signInWithGoogle,
        signOut,
        setDisplayName,
        setAvatar,
        takenName,
        dismissTakenName: () => setTakenName(null),
        error,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
