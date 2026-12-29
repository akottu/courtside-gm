"use client";

import { trackDraftFinished, trackShare } from "@/data/track";
import { PoolLabel } from "@/components/ui/TeamBadge";
import Icon, { IconText } from "@/components/ui/Icon";
import RatingLine from "@/components/results/RatingLine";
import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import BackButton, { backTargetOf, NEW_GAME_VS } from "@/components/play/BackButton";
import { ResultActions } from "@/components/draft/ModeResults";
import GroupInfoButtons, { GroupGameContext } from "@/components/group/GroupInfoButtons";
import GroupSeriesView from "@/components/group/GroupSeriesView";
import ChatPanel from "@/components/social/ChatPanel";
import { invitesOf, waitingInvites } from "@/domain/pvp/groupInvites";
import GroupInvites from "@/components/group/GroupInvites";
import InviteByName from "@/components/social/InviteByName";
import LiveClock from "@/components/play/LiveClock";
import PlayerCard from "@/components/draft/PlayerCard";
import TagTeamResults from "@/components/group/TagTeamResults";
import SealedListForm from "@/components/draft/SealedListForm";
import SiteHeader from "@/components/site/SiteHeader";
import { useAuth } from "@/hooks/AuthContext";
import { announcePlayed } from "@/hooks/AchievementsContext";
import {
  groupAction,
  vsCpusAction,
  useGroupRerun,
  getGuestSession,
  saveGuestSession,
  groupTurn,
  useGroup,
  type GroupMatchRow,
  type GroupMemberRow,
} from "@/hooks/groupClient";
import type { BracketSeries, GroupResults, GroupState } from "@/domain/pvp/groupDraft";
import { FORFEIT_AFTER_MS, LIVE_BID_SECONDS, LIVE_LIST_MINUTES } from "@/domain/pvp/pvp";
import { categoryName } from "@/domain/simulation/stats";
import { supabase } from "@/data/supabase";
import ShareButton, { lineupIds } from "@/components/results/ShareButton";
import GroupGauntlet from "@/components/group/GroupGauntlet";
import { GAUNTLET_TIERS, hoursLabel, roundHoursLabel } from "@/domain/pvp/groupGauntlet";
import { cpuSeatTier, isCpuSeatId, type CpuTier } from "@/domain/cpu/cpu";
import { useTabTitle } from "@/hooks/useTabTitle";
import GroupRounds from "@/components/group/GroupRounds";
import VisualBracket from "@/components/group/VisualBracket";
import RoundRobinTable from "@/components/group/RoundRobinTable";
import { groupPlaceCoins, groupPrizeLines } from "@/domain/progression/coins";
import Coins from "@/components/ui/Coins";
import PrizeLine from "@/components/progression/PrizeLine";
import { chemistryBonuses, chemistryBoost } from "@/domain/draft/chemistry";
import { teamStrength } from "@/domain/simulation/simulation";
import TagTeamLobby from "@/components/group/TagTeamLobby";
import { TAG_TEAM_BUDGET } from "@/domain/pvp/tagTeam";

const primaryBtn =
  "rounded-xl bg-lime-400 px-5 py-2.5 font-bold text-black transition hover:bg-lime-300 active:scale-[0.98] disabled:opacity-50";
const secondaryBtn =
  "rounded-xl border border-neutral-700 bg-neutral-800 px-5 py-2.5 font-bold text-neutral-300 transition hover:bg-neutral-700 disabled:opacity-50";

function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main className={`mx-auto flex min-h-[70vh] ${wide ? "max-w-4xl" : "max-w-xl"} flex-col gap-5 px-4 py-10`}>
        <GroupInfoButtons />
        {children}
      </main>
    </>
  );
}

/** A seat's rating move: "1097 → 1111 +14", or just the change when the end rating wasn't kept. */
function RatingMove({ member }: { member?: GroupMemberRow }) {
  const change = member?.rating_change;
  if (change == null) return <span className="w-28 shrink-0 text-right font-num text-2xs text-neutral-600">–</span>;
  const after = member?.rating_after;
  return (
    <span className="w-28 shrink-0 whitespace-nowrap text-right font-num text-2xs text-neutral-400">
      {after != null && (
        <>
          {after - change} → <span className="text-neutral-200">{after}</span>{" "}
        </>
      )}
      <span className={change > 0 ? "text-emerald-400" : change < 0 ? "text-red-400" : "text-neutral-400"}>
        {change > 0 ? "+" : ""}
        {change}
      </span>
    </span>
  );
}

const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

export default function GroupPage({ params }: { params: { id: string } }) {
  const { user: chatUser, displayName: chatName } = useAuth();
  const [guestSession, setGuestSession] = useState<{ guestId: string; guestToken: string; name: string } | null>(null);

  // Load guest session from localStorage on mount
  useEffect(() => {
    if (!chatUser) {
      const saved = getGuestSession(params.id);
      if (saved) setGuestSession(saved);
    }
  }, [params.id, chatUser]);

  const effectiveUserId = chatUser?.id ?? guestSession?.guestId ?? null;
  const effectiveName = chatUser ? chatName : (guestSession?.name ?? "Guest");
  const {
    match: chatMatch,
    members: chatMembers,
    rejoinCode,
  } = useGroup(params.id, chatUser?.id ?? null, !chatUser ? guestSession : null);
  const showChat = Boolean(chatMatch && effectiveUserId);
  // Tag Team: once the draft is on, your chat is your team's own.
  const myTeam =
    chatMatch?.mode === "tag-team" && chatMatch.status !== "waiting"
      ? (chatMembers.find((m) => m.user_id === effectiveUserId)?.team ?? null)
      : null;

  return (
    <>
      <GroupGameContext.Provider
        value={chatMatch ? { mode: chatMatch.mode ?? null, category: chatMatch.category } : null}
      >
        <GroupPageInner params={params} guestSession={guestSession} onGuestJoined={setGuestSession} />
      </GroupGameContext.Provider>
      {!chatUser && guestSession && rejoinCode && <GuestRejoinCode code={rejoinCode} />}
      {showChat && (
        <ChatPanel
          groupId={params.id}
          userId={effectiveUserId!}
          displayName={effectiveName}
          isPublic={chatMatch!.visibility === "public"}
          team={myTeam}
        />
      )}
    </>
  );
}

/** Shown to guests the whole game: name + this code rejoins from any device. */
function GuestRejoinCode({ code }: { code: string }) {
  return (
    <div
      className="fixed bottom-3 left-3 z-float rounded-xl border border-neutral-700 bg-neutral-900/95 px-3 py-2 text-left shadow-lg"
      title="To rejoin from another device, enter your name and this code"
    >
      <p className="text-3xs font-bold uppercase tracking-widest text-neutral-500">Rejoin code</p>
      <p className="font-num text-sm font-bold tracking-[0.2em] text-lime-300">{code}</p>
    </div>
  );
}

/** A group game's name: The Cut, Sealed List, Read the Room, or Playoff Run (rows from before modes too). */
const groupName = (mode: string | null | undefined) =>
  mode === "gauntlet"
    ? "The Cut"
    : mode === "sealed-list"
      ? "Sealed List"
      : mode === "read-the-room"
        ? "Read the Room"
        : mode === "tag-team"
          ? "Tag Team"
          : "Playoff Run";

/** "The Cut · lobby 3/8", "Playoff Run · in progress", "The Cut · finished 2nd". */
function groupTabTitle(match: GroupMatchRow | null, members: GroupMemberRow[], userId: string | null): string | null {
  if (!match || !userId || !members.some((m) => m.user_id === userId)) return null;
  const mode = groupName(match.mode);
  if (match.status === "waiting") return `${mode} · lobby ${members.length}/${match.size}`;
  if (match.status === "cancelled") return `${mode} · cancelled`;
  if (match.status === "done") {
    const place = members.find((m) => m.user_id === userId)?.place;
    const ord = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);
    return place ? `${mode} · finished ${ord(place)}` : `${mode} · final`;
  }
  return `${mode} · in progress`;
}

function GroupPageInner({
  params,
  guestSession,
  onGuestJoined,
}: {
  params: { id: string };
  guestSession: { guestId: string; guestToken: string; name: string } | null;
  onGuestJoined: (s: { guestId: string; guestToken: string; name: string }) => void;
}) {
  const { enabled, loading: authLoading, user, signInWithGoogle } = useAuth();

  // All hooks must be called unconditionally (React rules of hooks)
  const effectiveUserId = user?.id ?? guestSession?.guestId ?? null;
  const { match, members, myList, myBid, roundBids, loading, error, refresh } = useGroup(
    params.id,
    user?.id ?? null,
    !user ? guestSession : null,
  );
  // The tab says what you're playing; the shared title stays for link previews and invitees.
  useTabTitle(groupTabTitle(match, members, effectiveUserId));
  const groupDone = match?.status === "done" && members.some((m) => m.user_id === effectiveUserId);
  useEffect(() => {
    if (groupDone) trackDraftFinished();
  }, [groupDone]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestJoining, setGuestJoining] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [guestCode, setGuestCode] = useState("");
  const [needsCode, setNeedsCode] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  // no longer need global cpuDifficulty state — difficulty is set per CPU after adding

  // Spectator fetch: when no user/guest, try loading finished match results directly
  const [spectatorMatch, setSpectatorMatch] = useState<GroupMatchRow | null>(null);
  const [spectatorLoading, setSpectatorLoading] = useState(false);
  useEffect(() => {
    if (user || guestSession || !supabase) return;
    let cancelled = false;
    setSpectatorLoading(true);
    void supabase
      .from("group_matches")
      .select("*")
      .eq("id", params.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data) setSpectatorMatch(data as GroupMatchRow);
        if (!cancelled) setSpectatorLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [params.id, user, guestSession]);

  const act = useCallback(
    async (body: Parameters<typeof groupAction>[0]) => {
      setBusy(true);
      setActionError(null);
      const result = await groupAction(body);
      setBusy(false);
      if (!result.ok) setActionError(result.error);
      void refresh();
    },
    [refresh],
  );

  async function handleGuestJoin() {
    if (guestName.trim().length < 2) {
      setGuestError("Name must be at least 2 characters.");
      return;
    }
    setGuestJoining(true);
    setGuestError(null);
    try {
      const res = await fetch("/api/group/guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: params.id,
          guestName: guestName.trim(),
          ...(guestCode.trim() ? { rejoinCode: guestCode.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsCode) setNeedsCode(true);
        setGuestError(data.error ?? "Couldn't join.");
        return;
      }
      const session = { guestId: data.guestId, guestToken: data.guestToken, name: data.name };
      saveGuestSession(params.id, session);
      onGuestJoined(session);
      // Don't call refresh() here — it's a stale closure from before guestSession
      // was set, so it points to refreshAsUser which returns early for guests.
      // The useEffect in useGroup re-fires when guestSession changes and handles it.
    } catch {
      setGuestError("Network error. Try again.");
    } finally {
      setGuestJoining(false);
    }
  }

  // --- Render logic ---

  // Spectators can view finished matches without signing in
  if (
    !user &&
    !guestSession &&
    spectatorMatch?.status === "done" &&
    spectatorMatch.mode === "gauntlet" &&
    spectatorMatch.gauntlet
  ) {
    return <GroupGauntlet match={spectatorMatch} members={[]} userId="spectator" refresh={() => {}} />;
  }
  if (!user && !guestSession && spectatorMatch?.status === "done" && spectatorMatch.results && spectatorMatch.state) {
    return (
      <GroupResultsView
        match={spectatorMatch}
        state={spectatorMatch.state}
        results={spectatorMatch.results}
        userId="spectator"
      />
    );
  }
  if (!user && !guestSession && spectatorLoading) {
    return (
      <Shell>
        <p className="text-center text-neutral-500">Loading&hellip;</p>
      </Shell>
    );
  }

  if (!enabled && !guestSession)
    return (
      <Shell>
        <p className="text-center text-neutral-400">Group matches need accounts, which aren&rsquo;t set up here.</p>
      </Shell>
    );
  if (authLoading && !guestSession)
    return (
      <Shell>
        <p className="text-center text-neutral-500">Checking your account&hellip;</p>
      </Shell>
    );

  if (!user && !guestSession) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-5 py-12 text-center">
          <h1 className="text-2xl font-title font-extrabold text-white">
            You&rsquo;re invited to{" "}
            {spectatorMatch?.mode === "gauntlet"
              ? "The Cut"
              : spectatorMatch
                ? `a ${groupName(spectatorMatch.mode)}`
                : "a group game"}
          </h1>
          <p className="text-sm text-neutral-400">Jump in with a name, or sign in to save your stats.</p>

          {/* Guest join */}
          <div className="flex w-full max-w-xs flex-col gap-2">
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void handleGuestJoin()}
              placeholder="Enter your name"
              aria-label="Your name"
              maxLength={20}
              className="rounded-xl border border-neutral-700 bg-neutral-900 px-4 py-3 text-center text-[16px] font-semibold text-white placeholder-neutral-600 focus:border-lime-400 focus:outline-none"
            />
            {needsCode && (
              <input
                type="text"
                aria-label="Rejoin code"
                value={guestCode}
                onChange={(e) => setGuestCode(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void handleGuestJoin()}
                placeholder="Rejoin code"
                maxLength={8}
                autoCapitalize="characters"
                className="rounded-xl border border-neutral-700 bg-neutral-900 px-4 py-3 text-center font-num text-[16px] font-semibold uppercase tracking-[0.2em] text-white placeholder-neutral-600 focus:border-lime-400 focus:outline-none"
              />
            )}
            <button
              onClick={() => void handleGuestJoin()}
              disabled={guestJoining || guestName.trim().length < 2}
              className={primaryBtn}
            >
              {guestJoining ? "Joining…" : needsCode ? "Rejoin" : "Join as Guest"}
            </button>
            {guestError && <p className="text-xs text-red-400">{guestError}</p>}
          </div>

          {/* Divider */}
          <div className="flex w-full max-w-xs items-center gap-3">
            <div className="h-px flex-1 bg-neutral-800" />
            <span className="text-xs text-neutral-600">or</span>
            <div className="h-px flex-1 bg-neutral-800" />
          </div>

          {/* Google sign in */}
          <button onClick={() => void signInWithGoogle()} className={secondaryBtn}>
            Sign in with Google
          </button>
          <p className="text-2xs text-neutral-600">Sign in to track your wins, achievements, and play online.</p>
        </div>
      </Shell>
    );
  }
  if (loading && !match)
    return (
      <Shell>
        <p className="text-center text-neutral-500">Loading the match&hellip;</p>
      </Shell>
    );
  if (!match || match.status === "cancelled") {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <h1 className="text-2xl font-title font-extrabold text-white">
            {match ? "Match cancelled" : "Match not found"}
          </h1>
          {!match && error && error !== "not_found" && <p className="text-sm text-neutral-400">{error}</p>}
          <BackButton to={match ? backTargetOf(match) : "home"} />
        </div>
      </Shell>
    );
  }

  const cat = categoryName(match.category);
  const isMember = members.some((m) => m.user_id === effectiveUserId);
  const invitedMe = waitingInvites(invitesOf(match.invited)).some((i) => i.id === effectiveUserId);
  const isHost = user ? match.host_id === user.id : false;
  const errorLine = actionError && <p className="text-center text-sm text-red-400">{actionError}</p>;

  const gauntlet = match.mode === "gauntlet";

  if (match.status === "waiting") {
    const link = typeof window !== "undefined" ? window.location.href : "";
    // Online lobbies run themselves: nobody starts, cancels, kicks or adds CPUs.
    const online = match.visibility === "public";
    const runs = isHost && !online;
    return (
      <Shell>
        <div className="text-center">
          <p className={`text-xs font-bold uppercase tracking-widest text-lime-400`}>
            {gauntlet ? (
              <>
                <IconText text="✂️ The Cut · " />
                {new Set(match.gauntlet?.rounds.map((r) => r.category)).size > 1 ? (
                  "a new pool each round"
                ) : (
                  <PoolLabel id={match.category} name={cat} />
                )}
              </>
            ) : (
              <>
                <IconText
                  text={
                    match.mode === "sealed-list"
                      ? "📝 Sealed List · "
                      : match.mode === "read-the-room"
                        ? "🎯 Read the Room · "
                        : match.mode === "tag-team"
                          ? "🤝 Tag Team · "
                          : "🏆 Playoff Run · "
                  }
                />
                <PoolLabel id={match.category} name={cat} />
              </>
            )}
          </p>
          <h1 className="mt-1 text-2xl font-title font-extrabold text-white">
            {members.length} of {match.size} GMs in
          </h1>
          {gauntlet ? (
            <p className="mt-1 text-sm text-neutral-400">
              {match.gauntlet?.elimination ? (
                <>
                  Last GM standing. Each round everyone drafts the same pool against the same CPU, and the lowest team
                  score is cut; tied for last, more money left survives. The CPU climbs from Rookie to Legend as the
                  field shrinks. Each round moves on once everyone&rsquo;s played it, or after{" "}
                  {roundHoursLabel(match.gauntlet.elimination.roundHours)}. Ratings move only between the people here.
                </>
              ) : (
                <>
                  Seven rounds against the CPU, Rookie up to Legend, out at your first series lost. Everyone gets the
                  same pool and the same CPU each round and plays on their own time, with{" "}
                  {hoursLabel(match.gauntlet?.hours ?? 48)} from the start. Furthest run wins; ratings move only between
                  the people here.
                </>
              )}
            </p>
          ) : (
            <p className="mt-1 text-sm text-neutral-400">
              {match.mode === "tag-team" ? (
                <>
                  Two teams, one shared 5-man roster each. Every team gets ${TAG_TEAM_BUDGET}, split evenly between its
                  GMs. Players come up one at a time: each GM bids from their own share, and your team&rsquo;s bid is
                  your bids added together. The higher team total wins, and each GM pays only what they put in. You see
                  your teammates&rsquo; bids as they go in; talk it over in your team&rsquo;s chat, then the teams play
                  a best-of-7.
                </>
              ) : (
                <>One shared pool of {match.size * 5}. </>
              )}{" "}
              {match.format === "sealed"
                ? match.pace === "live"
                  ? `Everyone submits a sealed list, with ${LIVE_LIST_MINUTES} minutes to lock in once it starts, so stay on this page.`
                  : `Everyone submits a sealed list on the whole pool, with ${online ? "a week" : "a day"} to get it in.`
                : match.format === "live"
                  ? `Players come up one at a time, with a ${LIVE_BID_SECONDS}-second clock on each, so stay on this page.`
                  : `Players come up one at a time, with a day for everyone to bid on each. Come back whenever.`}{" "}
              {match.mode === "read-the-room"
                ? "Everyone bids blind, and the middle bid wins, not the highest (the lower middle one on an even count); a tie there goes to whoever has more money left. Every bid is shown before the next player. "
                : ""}
              {match.mode === "tag-team"
                ? ""
                : match.mode === "sealed-list"
                  ? "Then every team plays every other in a best-of-7: most series won takes it, point differential breaks ties. Ratings move between the people here by where they finish."
                  : "Then the teams play a seeded playoff bracket, and ratings move between the people here by how far they get."}
            </p>
          )}
        </div>

        {match.mode === "tag-team" ? (
          <TagTeamLobby
            matchId={match.id}
            members={members}
            size={match.size}
            userId={effectiveUserId}
            host={runs}
            busy={busy}
            act={(body) => void act(body)}
          />
        ) : (
          <ul className="flex flex-col gap-1.5">
            {Array.from({ length: match.size }).map((_, i) => {
              const m = members[i];
              if (m) {
                const tier = m.cpu ? cpuSeatTier(m.user_id) : null;
                const tierInfo = GAUNTLET_TIERS.find((t) => t.difficulty === tier);
                return (
                  <li
                    key={m.user_id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-neutral-800 bg-neutral-900/50 px-4 py-2.5 text-sm text-white"
                  >
                    <span className="min-w-0 truncate font-semibold">
                      {/* The host picks the level beside the name, so it isn't repeated in it. */}
                      {m.cpu && runs ? m.name.replace(/\s*\(.*\)$/, "") : m.name}
                      {m.user_id === effectiveUserId && (
                        <span className="ml-1.5 text-3xs font-bold uppercase text-brand-400">you</span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {!online && m.user_id === match.host_id && (
                        <span className="text-2xs text-neutral-500">host</span>
                      )}
                      {m.cpu && runs && tier && (
                        <label className="relative flex items-center">
                          <span className="sr-only">{m.name.replace(/\s*\(.*\)$/, "")} level</span>
                          <select
                            value={tier}
                            disabled={busy}
                            onChange={(e) =>
                              void act({
                                op: "set_cpu_difficulty",
                                id: match.id,
                                userId: m.user_id,
                                difficulty: e.target.value as CpuTier,
                              })
                            }
                            style={{ color: tierInfo?.color }}
                            className="cursor-pointer appearance-none rounded-lg border border-neutral-700 bg-neutral-800/80 py-1 pl-2 pr-6 text-xs font-bold outline-none transition hover:border-neutral-500 focus-visible:border-lime-400 disabled:opacity-60"
                          >
                            {GAUNTLET_TIERS.map((t) => (
                              <option key={t.difficulty} value={t.difficulty} className="bg-neutral-900 text-white">
                                {t.emoji} {t.name}
                              </option>
                            ))}
                          </select>
                          <Icon
                            name="keyboard_arrow_down"
                            className="pointer-events-none absolute right-1.5 text-sm text-neutral-500"
                          />
                        </label>
                      )}
                      {runs && m.user_id !== effectiveUserId && (
                        <button
                          onClick={() => void act({ op: "kick", id: match.id, userId: m.user_id })}
                          disabled={busy}
                          className="text-3xs font-semibold text-red-400/70 hover:text-red-400 transition"
                        >
                          kick
                        </button>
                      )}
                    </span>
                  </li>
                );
              }
              // Empty seat — only the FIRST empty slot is clickable to add a CPU
              const isNextEmpty = i === members.length;
              return (
                <li
                  key={`empty-${i}`}
                  className={`flex items-center justify-between rounded-xl border border-dashed border-neutral-800 px-4 py-2.5 text-sm text-neutral-600 ${
                    runs && isNextEmpty
                      ? "cursor-pointer hover:border-neutral-600 hover:text-neutral-400 transition"
                      : ""
                  }`}
                  onClick={runs && isNextEmpty ? () => void act({ op: "add_cpu", id: match.id }) : undefined}
                >
                  <span className="font-semibold">{runs && isNextEmpty ? "+ Add CPU" : "Open seat"}</span>
                </li>
              );
            })}
          </ul>
        )}

        <GroupInvites
          invited={match.invited}
          userId={effectiveUserId}
          seated={isMember}
          busy={busy}
          onAccept={() => void act({ op: "join", id: match.id })}
          onDecline={() => void act({ op: "decline_invite", id: match.id })}
        />

        <InviteByName
          matchLink={link}
          onInvite={user ? (targetId) => void act({ op: "invite", id: match.id, userIds: [targetId] }) : undefined}
        />

        <p className="text-center text-xs text-neutral-500">
          or join code <span className="font-num text-base font-bold tracking-widest text-lime-300">{match.code}</span>
        </p>

        <div className="flex flex-wrap justify-center gap-3">
          {/* Someone invited answers in the invites box (Accept or Decline) instead. */}
          {!isMember && !invitedMe && (effectiveUserId || guestSession) && (
            <button className={primaryBtn} disabled={busy} onClick={() => void act({ op: "join", id: match.id })}>
              {busy ? "Joining…" : "Take a seat"}
            </button>
          )}
          <button
            className={isMember ? primaryBtn : secondaryBtn}
            onClick={() => {
              trackShare("invite");
              void navigator.clipboard?.writeText(link).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              });
            }}
          >
            {copied ? "Copied!" : "Copy invite link"}
          </button>
          {/* CPU adding is now done by clicking empty seats */}
          {runs && members.length >= 2 && (
            <button className={secondaryBtn} disabled={busy} onClick={() => void act({ op: "start", id: match.id })}>
              Start{members.length < match.size ? ` with ${members.length}` : ""}
            </button>
          )}
          {isMember && (
            <button className={secondaryBtn} disabled={busy} onClick={() => void act({ op: "leave", id: match.id })}>
              Leave
            </button>
          )}
          {runs && (
            <button className={secondaryBtn} disabled={busy} onClick={() => void act({ op: "cancel", id: match.id })}>
              Cancel
            </button>
          )}
        </div>
        <p className="text-center text-xs text-neutral-600">
          {online
            ? `An Online lobby: it starts the moment all ${match.size} seats fill, and a new one opens.`
            : `The host starts ${gauntlet ? "the first round" : "the draft"} manually, or it auto-starts when every seat fills.`}
        </p>
        {errorLine}
        <BackButton to={backTargetOf(match)} className="mx-auto" />
      </Shell>
    );
  }

  if (gauntlet && match.gauntlet) {
    return (
      <GroupGauntlet
        match={match}
        members={members}
        userId={effectiveUserId ?? "spectator"}
        refresh={() => void refresh()}
      />
    );
  }

  // Finished games: show results to anyone with the link, even non-members
  if (match.status === "done" && match.results && match.state) {
    const mine = members.find((m) => m.user_id === effectiveUserId);
    return (
      <GroupResultsView
        match={match}
        state={match.state}
        results={match.results}
        userId={effectiveUserId ?? "spectator"}
        rating={mine?.rating_change != null ? { change: mine.rating_change, after: mine.rating_after } : null}
        members={members}
      />
    );
  }

  if (!isMember && isHost && match.state) {
    const waiting = members.filter((m) => !m.cpu && !m.submitted);
    const sealed = match.format === "sealed";
    const clockOut = match.list_deadline ? Date.now() >= new Date(match.list_deadline).getTime() : false;
    return (
      <Shell wide>
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-lime-400">
            Group draft &middot; <PoolLabel id={match.category} name={cat} /> &middot; {match.size} GMs &middot;
            you&rsquo;re hosting
          </p>
          <h1 className="mt-1 text-2xl font-title font-extrabold text-white">
            {sealed ? `${members.length - waiting.length} of ${members.length} lists in` : "Draft in progress"}
          </h1>
        </div>
        {sealed && match.list_deadline && (
          <div className="-mt-1 flex justify-center">
            <LiveClock
              key={match.list_deadline}
              small
              label="Lists due in"
              warnAt={3600}
              deadline={match.list_deadline}
              onExpire={() => void refresh()}
            />
          </div>
        )}
        <div className="flex flex-wrap justify-center gap-1.5">
          {members.map((m) => (
            <span
              key={m.user_id}
              className={`rounded-full border px-2.5 py-1 text-2xs font-semibold ${
                m.submitted || m.cpu
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-neutral-800 text-neutral-500"
              }`}
            >
              {m.submitted || m.cpu ? (
                <>
                  <Icon name="check" />{" "}
                </>
              ) : (
                ""
              )}
              {m.name}
            </span>
          ))}
        </div>
        {sealed && waiting.length > 0 && (
          <p className="text-center text-xs text-neutral-500">Waiting on {waiting.map((m) => m.name).join(", ")}</p>
        )}
        {errorLine}
        {sealed && clockOut && waiting.length > 0 && (
          <button
            className="mx-auto rounded-xl bg-lime-400 px-4 py-2 text-sm font-bold text-black transition hover:bg-lime-300 disabled:opacity-50"
            disabled={busy}
            onClick={() => void act({ op: "force", id: match.id })}
          >
            Time&rsquo;s up &mdash; play it out (missing lists pass on everyone)
          </button>
        )}

        {/* Host commissioner view: pool + bids */}
        {sealed && !match.host_plays && <HostBidView matchId={match.id} />}

        <BackButton to={backTargetOf(match)} className="mx-auto" />
      </Shell>
    );
  }

  if (!isMember || !match.state) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <h1 className="text-2xl font-title font-extrabold text-white">This draft is already underway</h1>
          <BackButton to={backTargetOf(match)} />
        </div>
      </Shell>
    );
  }

  if (match.format !== "sealed") {
    return (
      <GroupRounds
        match={match}
        state={match.state}
        members={members}
        userId={effectiveUserId!}
        myBid={myBid && myBid.turn === groupTurn(match) ? myBid : null}
        roundBids={roundBids.filter((b) => b.turn === groupTurn(match))}
        busy={busy}
        errorLine={errorLine}
        onBid={(passed, amount) => void act({ op: "bid", id: match.id, passed, amount })}
        onTimeout={() => void groupAction({ op: "timeout", id: match.id }).then(() => void refresh())}
        onPlace={(slot) => void act({ op: "place", id: match.id, slot })}
      />
    );
  }

  const me = members.find((m) => m.user_id === effectiveUserId);
  const waitingOn = members.filter((m) => !m.submitted);
  const live = match.pace === "live";
  // Lists have a day (a few minutes, live); past that, whoever has submitted
  // can play it out. Groups from before the clock use the old 3-day rule.
  const timeUp = match.list_deadline ? Date.now() >= new Date(match.list_deadline).getTime() : false;
  const canForce =
    !live &&
    Boolean(me?.submitted) &&
    (match.list_deadline ? timeUp : Date.now() - new Date(match.last_move_at).getTime() >= FORFEIT_AFTER_MS);

  return (
    <Shell>
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-lime-400">
          Group draft &middot; <PoolLabel id={match.category} name={cat} /> &middot; {match.size} GMs
        </p>
        <h1 className="mt-1 text-2xl font-title font-extrabold text-white">Submit your sealed list</h1>
      </div>
      {!live && match.list_deadline && (
        <div className="-mt-1 flex justify-center">
          <LiveClock
            key={match.list_deadline}
            small
            label="Lists due in"
            warnAt={3600}
            deadline={match.list_deadline}
            onExpire={() => {
              if (me?.submitted) void groupAction({ op: "force", id: match.id }).then(() => void refresh());
            }}
          />
        </div>
      )}
      {live && (
        <div className="-mt-1 flex flex-col items-center gap-1">
          <LiveClock
            key={match.list_deadline ?? "none"}
            label="Lists due in"
            warnAt={20}
            deadline={match.list_deadline}
            onExpire={() => void groupAction({ op: "force", id: match.id }).then(() => void refresh())}
          />
          <p className="text-2xs text-neutral-600">When time&rsquo;s up, anyone without a list passes on everyone.</p>
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-1.5">
        {members.map((m) => (
          <span
            key={m.user_id}
            className={`rounded-full border px-2.5 py-1 text-2xs font-semibold ${
              m.submitted
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-neutral-800 text-neutral-500"
            }`}
          >
            {m.submitted ? (
              <>
                <Icon name="check" />{" "}
              </>
            ) : (
              ""
            )}
            {m.user_id === effectiveUserId ? "You" : m.name}
          </span>
        ))}
      </div>
      <p className="-mt-2 text-center text-2xs text-neutral-600">
        Tie priority: {match.state.priority.map((seat, i) => `${i + 1}. ${match.state!.seats[seat].name}`).join(" · ")}
      </p>

      {me?.submitted && !adjusting ? (
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-5 py-4 text-center">
            <p className="text-sm font-semibold text-emerald-300">Your list is locked in!</p>
            <p className="mt-1 text-xs text-neutral-500">
              {myList
                ? `$${myList.filter((b) => !b.passed).reduce((s, b) => s + b.amount, 0)} across ${myList.filter((b) => !b.passed).length} players`
                : "Submitted"}
            </p>
          </div>
          <button
            onClick={() => setAdjusting(true)}
            className="rounded-lg border border-neutral-700 bg-neutral-800 px-4 py-2 text-xs font-semibold text-neutral-300 transition hover:bg-neutral-700"
          >
            Adjust bids
          </button>
        </div>
      ) : (
        <SealedListForm
          key={adjusting ? `${match.id}-adjust` : match.id}
          pool={match.state.pool}
          opponent={waitingOn.length === 0 ? "everyone" : waitingOn.length === 1 ? waitingOn[0].name : "everyone else"}
          busy={busy}
          submitted={null}
          initialBids={
            adjusting && myList
              ? myList.map((b) => ({ player_id: b.player_id, passed: b.passed, amount: b.amount }))
              : undefined
          }
          onSubmit={(list) => {
            setAdjusting(false);
            void act({ op: "list", id: match.id, bids: list });
          }}
          tieRule={
            match.mode === "read-the-room"
              ? "A tie at the median goes to whoever has more money left, then the tie priority list."
              : "A tie goes to whoever is highest on the tie priority list, who then drops to the bottom of it."
          }
          median={match.mode === "read-the-room"}
        />
      )}
      {errorLine}
      {canForce && (
        <button
          className="mx-auto text-xs font-semibold text-neutral-500 underline underline-offset-2 hover:text-lime-300"
          disabled={busy}
          onClick={() => void act({ op: "force", id: match.id })}
        >
          {match.list_deadline ? "Time's up" : "It's been 3 days"} &mdash; play it out without{" "}
          {waitingOn.map((m) => m.name).join(", ")} (they pass on everyone)
        </button>
      )}
      <BackButton to={backTargetOf(match)} className="mx-auto" />
    </Shell>
  );
}

interface HostBidData {
  pool: { id: number; name: string; rating: number; positions: string[] }[];
  bids: Record<number, { name: string; amount: number }[]>;
  submittedCount: number;
  totalMembers: number;
}

function HostBidView({ matchId }: { matchId: string }) {
  const [data, setData] = useState<HostBidData | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const { getAccessToken } = await import("@/data/getAccessToken");
      const token = await getAccessToken();
      const res = await fetch("/api/group/host-view", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ matchId }),
      });
      if (res.ok) {
        const d = await res.json();
        setData(d as HostBidData);
      }
    } catch {
      /* silent */
    }
    setLoading(false);
  }

  function handleToggle() {
    if (!open && !data) void load();
    setOpen((v) => !v);
  }

  return (
    <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60">
      <button onClick={handleToggle} className="flex w-full items-center justify-between px-5 py-4 text-left">
        <span className="text-sm font-bold uppercase tracking-widest text-lime-400">Commissioner View</span>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              void load();
            }}
            className="text-3xs text-neutral-500 hover:text-lime-300 transition"
          >
            <Icon name="refresh" /> Refresh
          </button>
          <span className="text-neutral-500">
            <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
          </span>
        </div>
      </button>
      {open && (
        <div className="px-5 pb-5">
          {loading && !data && <p className="text-xs text-neutral-500">Loading pool &amp; bids…</p>}
          {data && (
            <>
              <p className="mb-3 text-xs text-neutral-500">
                {data.submittedCount} of {data.totalMembers} lists submitted
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-800">
                      <th className="pb-2 pr-3 font-semibold text-neutral-400">Player</th>
                      <th className="pb-2 pr-3 text-right font-semibold text-neutral-400">OVR</th>
                      <th className="pb-2 font-semibold text-neutral-400">Bids</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.pool.map((p) => {
                      const playerBids = data.bids[p.id] ?? [];
                      return (
                        <tr key={p.id} className="border-b border-neutral-800/50">
                          <td className="font-player py-1.5 pr-3 font-semibold text-white">{p.name}</td>
                          <td className="py-1.5 pr-3 text-right font-rating text-neutral-400">{p.rating}</td>
                          <td className="py-1.5">
                            {playerBids.length === 0 ? (
                              <span className="text-neutral-700">—</span>
                            ) : (
                              <span className="text-neutral-300">
                                {playerBids.map((b, i) => (
                                  <span key={i}>
                                    {i > 0 && <span className="text-neutral-700">, </span>}
                                    <span className="font-money text-brand-400">${b.amount}</span>
                                    <span className="text-neutral-500"> {b.name}</span>
                                  </span>
                                ))}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function GroupResultsView({
  match,
  state,
  results,
  userId,
  rating = null,
  members = [],
}: {
  match: GroupMatchRow;
  state: GroupState;
  results: GroupResults;
  userId: string;
  /** Every seat's place and rating move (CPU levels' too), when the viewer can see the members. */
  members?: GroupMemberRow[];
  /** Your Playoff Run rating change, if this game was rated. */
  rating?: { change: number; after?: number | null } | null;
}) {
  // Finished group drafts count toward achievements.
  useEffect(() => {
    announcePlayed();
  }, [match.id]);

  const me = state.seats.findIndex((s) => s.userId === userId);
  const champ = state.seats[results.champion];
  // Run it back: you against a field of CPUs starts the same mode against a fresh field.
  const modeId = match.mode === "gauntlet" ? "group-gauntlet" : (match.mode ?? "playoff-run");
  const rerun = useGroupRerun(
    me >= 0 && state.seats.every((s, i) => i === me || isCpuSeatId(s.userId)) ? vsCpusAction(modeId) : null,
  );
  // Rating moves per seat, CPU levels included (src/server/groupServer settleGroup).
  const rated = members.some((m) => m.rating_change != null);
  // A round robin's series on show at the top: the final if Sealed List's playoffs were played, else your
  // first one, or any one picked below.
  const played = (results.table ? (results.games ?? []) : []).filter((g) => g.b !== null && g.series);
  const playoffs = results.table ? results.rounds : [];
  const [picked, setPicked] = useState<BracketSeries | null>(null);
  const seriesRef = useRef<HTMLElement>(null);
  // Tag Team is a 1v1 with two GMs a side: its result is one series, shown as a 1v1's is.
  if (state.teams)
    return (
      <TagTeamResults
        state={state}
        results={results}
        me={me}
        category={match.category}
        rating={rating}
        origin={backTargetOf(match)}
        vs={NEW_GAME_VS[backTargetOf(match)]}
        onRunItBack={rerun.run}
        rerunBusy={rerun.busy}
      />
    );
  const shownSeries =
    state.teams || !results.table
      ? null
      : (picked ?? playoffs.at(-1)?.[0] ?? played.find((g) => g.a === me || g.b === me) ?? played[0] ?? null);
  const pick = (s: BracketSeries) => {
    setPicked(s);
    seriesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const pickedPlayoff = playoffs.flatMap((round, r) =>
    round.flatMap((s, index) => (s === shownSeries ? [{ round: r, index }] : [])),
  )[0];
  const standings = state.seats
    .map((s, seat) => ({ seat, ...s, place: results.place[seat], rating: results.teamRatings[seat] }))
    .sort((a, b) => a.place - b.place || results.seeds.indexOf(a.seat) - results.seeds.indexOf(b.seat));

  return (
    <Shell wide>
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-lime-400">
          Group draft &middot; <PoolLabel id={match.category} name={categoryName(match.category)} /> &middot;{" "}
          {state.seats.length} GMs
        </p>
        <section
          aria-labelledby="champion-h"
          className="mx-auto mt-3 max-w-md rounded-2xl border-2 border-lime-400 bg-lime-400/10 px-6 py-5"
        >
          <p id="champion-h" className="text-xs uppercase tracking-widest text-neutral-400">
            Champion
          </p>
          <p className="mt-1 text-3xl font-title font-extrabold text-lime-300">
            {state.teams
              ? // Tag Team: the winning team, and who was on it.
                `Team ${state.teams[results.champion] + 1}${me >= 0 && state.teams[me] === state.teams[results.champion] ? " (you!)" : ""}`
              : results.champion === me
                ? "You!"
                : champ.name}
          </p>
          {state.teams && (
            <p className="mt-1 text-sm text-neutral-300">
              {state.seats
                .filter((_, seat) => state.teams![seat] === state.teams![results.champion])
                .map((s) => s.name)
                .join(" & ")}
            </p>
          )}
          {me >= 0 && results.champion !== me && (
            <p className="mt-1 text-sm text-neutral-400">You finished {ordinal(results.place[me])}</p>
          )}
          {rating && (
            <RatingLine label={`${groupName(match.mode)} rating`} change={rating.change} after={rating.after} />
          )}
        </section>
      </div>

      {me >= 0 && (
        <div className="-mt-2 flex justify-center">
          <ShareButton
            params={{
              k: "group",
              g: match.id,
              r: results.place[me],
              n: state.seats.length,
              c: match.category,
              o: results.champion === me ? "" : champ.name,
              p: lineupIds(state.seats[me].roster),
            }}
            text={
              results.champion === me
                ? `Won a ${state.seats.length}-GM draft on Courtside GM. Who's next?`
                : `Finished ${ordinal(results.place[me])} of ${state.seats.length} in a Courtside GM draft. Get in the next one:`
            }
          />
        </div>
      )}

      {shownSeries && (
        <section ref={seriesRef} aria-label="The series on show" className="scroll-mt-20">
          <GroupSeriesView state={state} series={shownSeries} me={me} strengths={results.teamRatings} />
        </section>
      )}

      {playoffs.length > 0 && (
        <section>
          <h2 className="mb-1 text-center text-sm font-bold uppercase tracking-widest text-lime-400">Playoffs</h2>
          <p className="mb-3 text-center text-xs text-neutral-500">
            The round robin&apos;s top four · tap a series to see its games
          </p>
          <VisualBracket
            results={results}
            state={state}
            mySeat={me}
            selected={pickedPlayoff ?? null}
            onSelect={(round, index) => pick(playoffs[round][index])}
          />
        </section>
      )}

      <section>
        <h2 className="mb-1 text-center text-sm font-bold uppercase tracking-widest text-lime-400">
          {results.table ? "Round robin" : "Bracket"}
        </h2>
        {results.table && (
          <p className="mb-3 text-center text-xs text-neutral-500">
            Every series is its own best-of-7 · tap one to see its games and box scores
          </p>
        )}
        {results.table ? (
          <RoundRobinTable results={results} state={state} mySeat={me} selected={shownSeries} onSelect={pick} />
        ) : (
          <VisualBracket results={results} state={state} mySeat={me} />
        )}
      </section>

      <section>
        <h2 className="mb-1 text-center text-sm font-bold uppercase tracking-widest text-lime-400">Standings</h2>
        <PrizeLine
          prizes={groupPrizeLines(standings.length)}
          note="CPU seats don't collect."
          className="mb-3 items-center text-center"
        />
        <ol className="flex flex-col gap-1.5">
          <li className="flex items-center gap-3 px-4 text-4xs font-bold uppercase tracking-wider text-neutral-600">
            <span className="w-9 shrink-0">Place</span>
            <span className="flex-1">GM</span>
            <span className="shrink-0">{results.table ? "Series" : "Seed"}</span>
            {rated && <span className="w-28 shrink-0 text-right">Rating</span>}
            <span className="w-14 shrink-0 text-right">Coins</span>
          </li>
          {standings.map((s) => {
            // By place, more the bigger the field (src/server/groupServer).
            const coins = groupPlaceCoins(s.place, standings.length);
            const isCpu = s.userId.startsWith("cpu-");
            return (
              <li
                key={s.seat}
                className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 ${s.seat === me ? "border-brand-500/50 bg-brand-500/5" : "border-neutral-800 bg-neutral-900/40"}`}
              >
                <span className="w-9 shrink-0 font-num text-xs font-bold text-neutral-500">{ordinal(s.place)}</span>
                <Link
                  href={`/profile/${s.userId}`}
                  className="min-w-0 flex-1 truncate text-sm font-semibold text-white hover:text-lime-300 transition"
                >
                  {s.name}
                </Link>
                <span className="shrink-0 font-num text-2xs text-neutral-500">
                  {results.table
                    ? (() => {
                        const row = results.table.find((r) => r.seat === s.seat);
                        return row ? `${row.wins}–${row.losses}` : "";
                      })()
                    : `#${results.seeds.indexOf(s.seat) + 1}`}
                </span>
                {rated && <RatingMove member={members.find((m) => m.user_id === s.userId)} />}
                <span className="w-14 shrink-0 text-right font-num text-2xs text-brand-400">
                  {isCpu ? <span className="text-neutral-600">–</span> : <Coins amount={coins} />}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section>
        <h2 className="mb-3 text-center text-sm font-bold uppercase tracking-widest text-lime-400">Teams</h2>
        <div className="grid gap-5 overflow-hidden sm:grid-cols-2">
          {[...standings]
            .sort((a, b) => (a.seat === me ? -1 : b.seat === me ? 1 : 0))
            .map((s) => {
              const bonuses = chemistryBonuses(s.roster, match.category);
              const base =
                s.roster.filter(Boolean).reduce((sum, e) => sum + e!.player.rating, 0) /
                s.roster.filter(Boolean).length;
              const final = teamStrength(s.roster) + chemistryBoost(s.roster, match.category);
              const changed = Math.abs(final - base) > 0.05;
              return (
                <div key={s.seat}>
                  <div className="mb-2 flex items-baseline justify-between pl-10">
                    <p className="text-sm font-semibold uppercase tracking-wide text-neutral-400">
                      {s.seat === me ? "Your team" : s.name}
                      <span className="text-neutral-500"> — {base.toFixed(1)}</span>
                      {changed && (
                        <>
                          <span className="text-neutral-600">
                            {" "}
                            <Icon name="arrow_forward" />{" "}
                          </span>
                          <span className={final > base ? "text-emerald-400" : "text-red-400"}>{final.toFixed(1)}</span>
                        </>
                      )}
                    </p>
                    <span className="font-money text-xs text-neutral-500 pr-0.5">${s.budget} left</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {s.roster.map((entry, i) =>
                      entry ? (
                        <PlayerCard
                          key={i}
                          player={entry.player}
                          showRating
                          yourBid={entry.paid}
                          slotIndex={i}
                          chemistryBonus={bonuses[i] || undefined}
                          size="row"
                        />
                      ) : null,
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </section>

      <DraftHistorySection state={state} me={me} />

      <ResultActions
        origin="home"
        mode={modeId}
        vs={NEW_GAME_VS[backTargetOf(match)]}
        onRunItBack={rerun.run}
        disabled={rerun.busy}
      />
      {rerun.error && <p className="mt-2 text-center text-sm text-red-400">{rerun.error}</p>}
    </Shell>
  );
}

function DraftHistorySection({ state, me }: { state: GroupState; me: number }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const picks = state.history.filter((h) => h.how !== "requeued");
  const skipCount = state.history.length - picks.length;
  const rows = showAll ? state.history : picks;

  return (
    <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
      >
        <span className="text-sm font-bold uppercase tracking-widest text-lime-400">Draft history</span>
        <span className="text-neutral-500">
          <Icon name={open ? "keyboard_arrow_up" : "keyboard_arrow_down"} />
        </span>
      </button>
      {open && (
        <div className="px-5 pb-5">
          {skipCount > 0 && (
            <button
              onClick={() => setShowAll((v) => !v)}
              className="mb-3 text-2xs font-semibold text-neutral-500 hover:text-neutral-300 transition"
            >
              {showAll ? "Hide passes" : `Show all (${skipCount} passes hidden)`}
            </button>
          )}
          <ol className="flex flex-col gap-1.5 text-xs text-neutral-400">
            {rows.map((h) => {
              const isSkip = h.how === "requeued";
              return (
                <li key={h.round} className={isSkip ? "text-neutral-600" : ""}>
                  <span className="font-num text-neutral-600">{h.round}.</span>{" "}
                  <span className="font-player font-semibold text-neutral-300">{h.player.name}</span>
                  {isSkip ? (
                    <span className="text-neutral-600"> — everyone passed</span>
                  ) : (
                    <>
                      {" "}
                      <Icon name="arrow_forward" />{" "}
                      <span className={h.winner === me ? "font-bold text-brand-400" : "text-white"}>
                        {h.winner === me ? "You" : state.seats[h.winner!].name}
                      </span>
                      <span className="font-money text-brand-500"> ${h.amountPaid}</span>
                      {h.how === "priority" && <span className="text-neutral-600"> (tiebreak)</span>}
                      {h.how === "free" && <span className="text-neutral-600"> (free)</span>}
                      {h.bids.length > 1 &&
                        h.how !== "free" &&
                        (() => {
                          const others = h.bids
                            .filter((b) => b.seat !== h.winner)
                            .filter((b) => !b.passed || b.dropped !== undefined)
                            .map((b) => {
                              const name = b.seat === me ? "You" : state.seats[b.seat].name;
                              if (b.dropped !== undefined) return `${name} $${b.dropped}✗`;
                              return `${name} $${b.amount}`;
                            });
                          if (others.length === 0) return null;
                          return (
                            <span className="text-neutral-600">
                              {" "}
                              · <IconText text={others.join(", ")} />
                            </span>
                          );
                        })()}
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
