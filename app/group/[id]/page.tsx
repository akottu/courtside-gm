"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ChatPanel from "@/components/ChatPanel";
import LiveClock from "@/components/play/LiveClock";
import RosterSlot from "@/components/RosterSlot";
import SealedListForm from "@/components/SealedListForm";
import SiteHeader from "@/components/SiteHeader";
import { useAuth } from "@/lib/AuthContext";
import { announcePlayed } from "@/lib/AchievementsContext";
import { groupAction, groupTurn, useGroup, type GroupMatchRow, type GroupMemberRow } from "@/lib/groupClient";
import type { GroupResults, GroupState } from "@/lib/groupDraft";
import { FORFEIT_AFTER_MS, LIVE_BID_SECONDS, LIVE_LIST_MINUTES } from "@/lib/pvp";
import { categoryName } from "@/lib/stats";
import ShareButton, { lineupIds } from "@/components/ShareButton";
import GroupRounds from "@/components/group/GroupRounds";
import VisualBracket from "@/components/group/VisualBracket";
import { describeRound } from "@/components/group/describeRound";

const primaryBtn =
  "rounded-xl bg-amber-500 px-5 py-2.5 font-bold text-black transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50";
const secondaryBtn =
  "rounded-xl border border-neutral-700 bg-neutral-800 px-5 py-2.5 font-bold text-neutral-300 transition hover:bg-neutral-700 disabled:opacity-50";

function Shell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <>
      <SiteHeader />
      <main className={`mx-auto flex min-h-[70vh] ${wide ? "max-w-4xl" : "max-w-xl"} flex-col gap-5 px-4 py-10`}>{children}</main>
    </>
  );
}

const ordinal = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);

export default function GroupPage({ params }: { params: { id: string } }) {
  const { user: chatUser, displayName: chatName } = useAuth();
  const { match: chatMatch } = useGroup(params.id, chatUser?.id ?? null);
  const showChat = Boolean(chatMatch && chatUser);
  return (
    <>
      <GroupPageInner params={params} />
      {showChat && (
        <ChatPanel
          groupId={params.id}
          userId={chatUser!.id}
          displayName={chatName}
          isPublic={chatMatch!.visibility === "public"}
        />
      )}
    </>
  );
}

function GroupPageInner({ params }: { params: { id: string } }) {
  const { enabled, loading: authLoading, user, signInWithGoogle } = useAuth();
  const { match, members, myList, myBid, loading, error, refresh } = useGroup(params.id, user?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Host's optional sealed-list deadline, as a datetime-local value ("" = a day from start).
  const [deadline, setDeadline] = useState("");

  async function act(body: Parameters<typeof groupAction>[0]) {
    setBusy(true);
    setActionError(null);
    const result = await groupAction(body);
    setBusy(false);
    if (!result.ok) setActionError(result.error);
    void refresh();
  }

  if (!enabled) return <Shell><p className="text-center text-neutral-400">Group matches need accounts, which aren&rsquo;t set up here.</p></Shell>;
  if (authLoading) return <Shell><p className="text-center text-neutral-500">Checking your account&hellip;</p></Shell>;
  if (!user) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <h1 className="text-2xl font-extrabold text-white">You&rsquo;re invited to a group draft</h1>
          <p className="text-sm text-neutral-400">Sign in to see who&rsquo;s in and grab a seat.</p>
          <button onClick={() => void signInWithGoogle()} className={primaryBtn}>Sign in with Google</button>
        </div>
      </Shell>
    );
  }
  if (loading && !match) return <Shell><p className="text-center text-neutral-500">Loading the match&hellip;</p></Shell>;
  if (!match || match.status === "cancelled") {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <h1 className="text-2xl font-extrabold text-white">{match ? "Match cancelled" : "Match not found"}</h1>
          {!match && error && error !== "not_found" && <p className="text-sm text-neutral-400">{error}</p>}
          <Link href="/" className="font-semibold text-amber-400">Back home</Link>
        </div>
      </Shell>
    );
  }

  const cat = categoryName(match.category);
  const isMember = members.some((m) => m.user_id === user.id);
  const isHost = match.host_id === user.id;
  const hostOnly = match.host_plays === false;
  const errorLine = actionError && <p className="text-center text-sm text-red-400">{actionError}</p>;

  if (match.status === "waiting") {
    const link = typeof window !== "undefined" ? window.location.href : "";
    const canPickDeadline = isHost && match.format === "sealed" && match.pace !== "live";
    // A seated host's lobby starts itself when full; a host-only lobby waits for the host.
    const canStart = isHost && members.length >= 3 && (hostOnly || members.length < match.size);
    const startDeadline = deadline ? new Date(deadline) : null;
    const startLabel = members.length === match.size ? "Start the draft" : `Start with ${members.length}`;
    return (
      <Shell>
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">Group draft &middot; {cat}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-white">
            {members.length} of {match.size} GMs in
          </h1>
          <p className="mt-1 text-sm text-neutral-400">
            One shared pool of {match.size * 5}.{" "}
            {match.format === "sealed"
              ? match.pace === "live"
                ? `Everyone submits a sealed list, with ${LIVE_LIST_MINUTES} minutes to lock in once it starts, so stay on this page.`
                : hostOnly
                  ? `Everyone submits a sealed list on the whole pool by the deadline ${match.host_name} sets.`
                  : `Everyone submits a sealed list on the whole pool, with a day to get it in.`
              : match.format === "live"
                ? `Players come up one at a time, with a ${LIVE_BID_SECONDS}-second clock on each, so stay on this page.`
                : `Players come up one at a time, with a day for everyone to bid on each. Come back whenever.`}{" "}
            Then the teams play a seeded playoff bracket.
            {match.visibility === "public" && " This lobby is listed in Online."}
          </p>
          {hostOnly && (
            <p className="mt-1 text-xs text-neutral-500">
              Hosted by {isHost ? "you" : match.host_name}, who isn&rsquo;t playing.
            </p>
          )}
        </div>

        <ul className="flex flex-col gap-1.5">
          {Array.from({ length: match.size }).map((_, i) => {
            const m = members[i];
            return (
              <li
                key={i}
                className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
                  m ? "border-neutral-800 bg-neutral-900/50 text-white" : "border-dashed border-neutral-800 text-neutral-600"
                }`}
              >
                <span className="font-semibold">
                  {m ? m.name : "Open seat"}
                  {m?.user_id === user.id && <span className="ml-1.5 text-[10px] font-bold uppercase text-amber-400">you</span>}
                </span>
                {m?.user_id === match.host_id && <span className="text-[11px] text-neutral-500">host</span>}
                {m && isHost && m.user_id !== user.id && (
                  <button
                    className="text-[11px] font-semibold text-neutral-500 underline-offset-2 hover:text-red-400 hover:underline disabled:opacity-50"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Remove ${m.name} from this draft?`)) void act({ op: "kick", id: match.id, userId: m.user_id });
                    }}
                  >
                    Remove
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4 text-center">
          <p className="break-all font-mono text-xs text-neutral-300">{link}</p>
          <p className="mt-2 text-xs text-neutral-500">
            join code <span className="font-mono text-base font-bold tracking-widest text-amber-400">{match.code}</span>
          </p>
        </div>

        {canPickDeadline && (
          <label className="flex flex-col gap-1 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
            <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">Lists due</span>
            <input
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-white [color-scheme:dark]"
            />
            <span className="text-[11px] text-neutral-500">
              {startDeadline
                ? `Lists lock ${startDeadline.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} your time. Anyone without one passes on everyone.`
                : "Leave it blank for a day from when you start. Set it once you're ready to start."}
            </span>
          </label>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          {!isMember && !(isHost && hostOnly) ? (
            <button className={primaryBtn} disabled={busy} onClick={() => void act({ op: "join", id: match.id })}>
              {busy ? "Joining…" : "Take a seat"}
            </button>
          ) : (
            <button
              className={primaryBtn}
              onClick={() =>
                void navigator.clipboard?.writeText(link).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                })
              }
            >
              {copied ? "Copied!" : "Copy invite link"}
            </button>
          )}
          {canStart && (
            <button
              className={secondaryBtn}
              disabled={busy}
              onClick={() =>
                void act({ op: "start", id: match.id, ...(startDeadline ? { deadline: startDeadline.toISOString() } : {}) })
              }
            >
              {startLabel}
            </button>
          )}
          {isHost ? (
            <button className={secondaryBtn} disabled={busy} onClick={() => void act({ op: "cancel", id: match.id })}>
              Cancel
            </button>
          ) : (
            isMember && (
              <button className={secondaryBtn} disabled={busy} onClick={() => void act({ op: "leave", id: match.id })}>
                Leave
              </button>
            )
          )}
        </div>
        <p className="text-center text-xs text-neutral-600">
          {hostOnly
            ? `${isHost ? "You start" : `${match.host_name} starts`} the draft once everyone's in.`
            : "The draft starts automatically when every seat is filled."}
        </p>
        {errorLine}
      </Shell>
    );
  }

  // A host who isn't playing watches the lists come in and calls time.
  if (!isMember && isHost && hostOnly && match.state && match.status === "active") {
    const timeUp = match.list_deadline ? Date.now() >= new Date(match.list_deadline).getTime() : false;
    const waitingOn = members.filter((m) => !m.submitted);
    return (
      <Shell>
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
            Group draft &middot; {cat} &middot; {match.size} GMs &middot; you&rsquo;re hosting
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-white">
            {waitingOn.length === 0 ? "Every list is in" : `${members.length - waitingOn.length} of ${members.length} lists in`}
          </h1>
        </div>
        {match.list_deadline && (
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
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                m.submitted ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-neutral-800 text-neutral-500"
              }`}
            >
              {m.submitted ? "✓ " : ""}
              {m.name}
            </span>
          ))}
        </div>
        <p className="text-center text-xs text-neutral-500">
          The draft plays out by itself once every list is in. You can&rsquo;t see anyone&rsquo;s bids.
        </p>
        {timeUp && waitingOn.length > 0 && (
          <button className={primaryBtn} disabled={busy} onClick={() => void act({ op: "force", id: match.id })}>
            Time&rsquo;s up &mdash; play it out ({waitingOn.map((m) => m.name).join(", ")} pass on everyone)
          </button>
        )}
        {errorLine}
        <Link href="/" className="mx-auto text-sm font-semibold text-neutral-500 hover:text-amber-400">&larr; Home</Link>
      </Shell>
    );
  }

  if ((!isMember && !(isHost && hostOnly && match.status === "done")) || !match.state) {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <h1 className="text-2xl font-extrabold text-white">This draft is already underway</h1>
          <Link href="/" className="font-semibold text-amber-400">Back home</Link>
        </div>
      </Shell>
    );
  }

  if (match.status === "done" && match.results) {
    return <GroupResultsView match={match} state={match.state} results={match.results} members={members} userId={user.id} />;
  }

  if (match.format !== "sealed") {
    return (
      <GroupRounds
        match={match}
        state={match.state}
        members={members}
        userId={user.id}
        myBid={myBid && myBid.turn === groupTurn(match) ? myBid : null}
        busy={busy}
        errorLine={errorLine}
        onBid={(passed, amount) => void act({ op: "bid", id: match.id, passed, amount })}
        onTimeout={() => void groupAction({ op: "timeout", id: match.id }).then(() => void refresh())}
        onPlace={(slot) => void act({ op: "place", id: match.id, slot })}
      />
    );
  }

  const me = members.find((m) => m.user_id === user.id);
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
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
          Group draft &middot; {cat} &middot; {match.size} GMs
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-white">Submit your sealed list</h1>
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
          <p className="text-[11px] text-neutral-600">When time&rsquo;s up, anyone without a list passes on everyone.</p>
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-1.5">
        {members.map((m) => (
          <span
            key={m.user_id}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              m.submitted ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-neutral-800 text-neutral-500"
            }`}
          >
            {m.submitted ? "✓ " : ""}
            {m.user_id === user.id ? "You" : m.name}
          </span>
        ))}
      </div>
      <p className="-mt-2 text-center text-[11px] text-neutral-600">
        Tie priority: {match.state.priority.map((seat, i) => `${i + 1}. ${match.state!.seats[seat].name}`).join(" · ")}
      </p>

      <SealedListForm
        key={match.id}
        pool={match.state.pool}
        opponent={waitingOn.length === 0 ? "everyone" : waitingOn.length === 1 ? waitingOn[0].name : "everyone else"}
        busy={busy}
        submitted={me?.submitted ? (myList ?? []) : null}
        onSubmit={(list) => void act({ op: "list", id: match.id, bids: list })}
        tieRule="A tie goes to whoever is highest on the tie priority list, who then drops to the bottom of it."
      />
      {errorLine}
      {canForce && (
        <button
          className="mx-auto text-xs font-semibold text-neutral-500 underline underline-offset-2 hover:text-amber-400"
          disabled={busy}
          onClick={() => void act({ op: "force", id: match.id })}
        >
          {match.list_deadline ? "Time's up" : "It's been 3 days"} &mdash; play it out without{" "}
          {waitingOn.map((m) => m.name).join(", ")} (they pass on everyone)
        </button>
      )}
      <Link href="/" className="mx-auto text-sm font-semibold text-neutral-500 hover:text-amber-400">&larr; Home</Link>
    </Shell>
  );
}

function GroupResultsView({
  match,
  state,
  results,
  members,
  userId,
}: {
  match: GroupMatchRow;
  state: GroupState;
  results: GroupResults;
  members: GroupMemberRow[];
  userId: string;
}) {
  // Finished group drafts count toward achievements.
  useEffect(() => {
    announcePlayed();
  }, [match.id]);

  const me = state.seats.findIndex((s) => s.userId === userId);
  const [showLog, setShowLog] = useState(false);
  const champ = state.seats[results.champion];
  const standings = state.seats
    .map((s, seat) => ({ seat, ...s, place: results.place[seat], rating: results.teamRatings[seat] }))
    .sort((a, b) => a.place - b.place || results.seeds.indexOf(a.seat) - results.seeds.indexOf(b.seat));
  const changeOf = (u: string) => members.find((m) => m.user_id === u)?.rating_change ?? null;

  return (
    <Shell wide>
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
          Group draft &middot; {categoryName(match.category)} &middot; {state.seats.length} GMs
        </p>
        <div className="mx-auto mt-3 max-w-md rounded-2xl border-2 border-amber-400 bg-amber-500/10 px-6 py-5">
          <p className="text-xs uppercase tracking-widest text-neutral-400">Champion</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-400">{results.champion === me ? "You!" : champ.name}</p>
          {me >= 0 && results.champion !== me && (
            <p className="mt-1 text-sm text-neutral-400">You finished {ordinal(results.place[me])}</p>
          )}
        </div>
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

      <section>
        <h2 className="mb-3 text-center text-sm font-bold uppercase tracking-widest text-amber-400">Bracket</h2>
        <VisualBracket results={results} state={state} mySeat={me} />
      </section>

      <section>
        <h2 className="mb-3 text-center text-sm font-bold uppercase tracking-widest text-amber-400">Standings</h2>
        <ol className="flex flex-col gap-1.5">
          {standings.map((s) => {
            const change = changeOf(s.userId);
            return (
              <li
                key={s.seat}
                className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 ${s.seat === me ? "border-amber-500/50 bg-amber-500/5" : "border-neutral-800 bg-neutral-900/40"}`}
              >
                <span className="w-9 font-mono text-xs font-bold text-neutral-500">{ordinal(s.place)}</span>
                <Link href={`/profile/${s.userId}`} className="min-w-0 flex-1 truncate text-sm font-semibold text-white hover:text-amber-300 transition">
                  {s.name}
                  <span className="ml-2 text-[11px] font-normal text-neutral-500">#{results.seeds.indexOf(s.seat) + 1} seed</span>
                </Link>
                <span className="font-mono text-xs text-neutral-400">team {s.rating.toFixed(1)}</span>
                {change !== null && (
                  <span className={`w-10 text-right font-mono text-xs font-bold ${change >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                    {change >= 0 ? "+" : ""}
                    {change}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section>
        <h2 className="mb-3 text-center text-sm font-bold uppercase tracking-widest text-amber-400">Teams</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {[...standings].sort((a, b) => (a.seat === me ? -1 : b.seat === me ? 1 : 0)).map((s) => (
            <div key={s.seat}>
              <p className="mb-2 text-sm font-semibold text-neutral-300">
                {s.seat === me ? "Your team" : s.name} <span className="text-neutral-600">&middot; ${s.budget} left</span>
              </p>
              <div className="flex flex-col gap-1.5">
                {s.roster.map((entry, i) => (
                  <RosterSlot key={i} entry={entry} index={i} showRating />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60">
        <button onClick={() => setShowLog((v) => !v)} className="flex w-full items-center justify-between px-5 py-4 text-left">
          <span className="text-sm font-bold uppercase tracking-widest text-amber-400">Draft history</span>
          <span className="text-neutral-500">{showLog ? "▲" : "▼"}</span>
        </button>
        {showLog && (
          <ol className="flex flex-col gap-1 px-5 pb-5 text-xs text-neutral-400">
            {state.history.map((h) => (
              <li key={h.round}>
                <span className="font-mono text-neutral-600">{h.round}.</span> {describeRound(h, state, me)}
              </li>
            ))}
          </ol>
        )}
      </section>

      <Link href="/" className="mx-auto text-sm font-semibold text-neutral-500 hover:text-amber-400">&larr; Home</Link>
    </Shell>
  );
}

