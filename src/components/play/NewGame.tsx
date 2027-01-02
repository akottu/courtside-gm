"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import ModeName from "@/components/kit/ModeName";
import { useState } from "react";
import { withGo } from "@/hooks/takeGoParam";
import { useRouter, useSearchParams } from "next/navigation";
import Icon, { EmojiIcon } from "@/components/ui/Icon";
import ModeUnlockActions from "@/components/modes/ModeUnlockActions";
import { useAuth } from "@/hooks/AuthContext";
import { useCpuLevelChoice } from "@/hooks/useCpuLevelChoice";
import { useCpuRatings } from "@/hooks/useCpuRatings";
import { useModeRatings } from "@/hooks/useModeRatings";
import { usePuzzleDays } from "@/hooks/usePuzzleDays";
import { useModeStatuses } from "@/hooks/useModeStatuses";
import { usePlayOnline } from "@/hooks/usePlayOnline";
import { groupAction, vsCpusAction } from "@/hooks/groupClient";
import { useFriendGame } from "@/hooks/useFriendGame";
import { usePoolAccess } from "@/hooks/usePoolAccess";
import { CPU_TIER_IDS, DIFFICULTY_LABELS } from "@/domain/cpu/cpu";
import {
  cpuStartHref,
  defaultOpponentFor,
  MODE_CATALOG,
  modesFor,
  onlineLobbyOf,
  startCopy,
  type Opponent,
} from "@/domain/modes/catalog";
import { poolPlayersNeeded } from "@/domain/modes/poolNeeds";
import AllModesBoard from "./AllModesBoard";
import CpuLevelSlider from "./CpuLevelSlider";
import FriendSettings from "./FriendSettings";
import JoinByCode from "./JoinByCode";
import ModeStandings from "./ModeStandings";
import NewGameModeList from "./NewGameModeList";
import OnlineSettings from "./OnlineSettings";
import ModeRatingLine from "./ModeRatingLine";
import ModeTileRating from "./ModeTileRating";
import { useModePlaces } from "@/hooks/useModePlaces";
import { OPPONENT_TONE } from "./opponentTone";
import OpenGames from "./OpenGames";
import ShopLink from "@/components/shop/ShopLink";
import OpponentPicker from "./OpponentPicker";
import PendingChallenges from "./PendingChallenges";
import PoolPicker from "./PoolPicker";
import PuzzleDoneMark from "./PuzzleDoneMark";
import YourGames from "./YourGames";

const OPPONENT_WORDS: Record<Opponent, string> = {
  solo: "solo",
  cpu: "vs CPU",
  friend: "with a friend",
  online: "online",
};

const isOpponent = (v: string | null): v is Opponent => v === "solo" || v === "cpu" || v === "friend" || v === "online";

/**
 * The New game screen: who you play (Solo, the CPU, a friend, someone online), the
 * modes that can be played that way (Solo: the runs and the daily puzzles), the pool and CPU level, and the
 * standings, then one button that starts it. ?vs= and ?mode= preselect.
 * Online also shows your games, challenges for you, open games to join and
 * your rating in each mode (this is the Online page: /play/online comes here).
 */
export default function NewGame() {
  const params = useSearchParams();
  const router = useRouter();
  const { user, signInWithGoogle } = useAuth();
  const unlocks = useModeStatuses();
  const online = usePlayOnline();
  const [opponent, setOpponent] = useState<Opponent>(() => {
    const vs = params.get("vs");
    // Without ?vs=, a ?mode= that's a run or a puzzle opens Solo.
    return isOpponent(vs) ? vs : defaultOpponentFor(MODE_CATALOG.find((m) => m.id === params.get("mode")));
  });
  const [modeId, setModeId] = useState(params.get("mode") ?? "standard");
  const [level, setLevel] = useCpuLevelChoice();
  const [category, setCategory] = useState(params.get("category") ?? "random");
  const [board, setBoard] = useState<"mode" | "all">("mode");
  // A group game vs CPUs is made on the server before it opens.
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  // One rating per mode, moved the same by every game of it: shown whoever you play.
  const ratings = useModeRatings(user?.id ?? null);
  const places = useModePlaces(user?.id ?? null);
  const tone = OPPONENT_TONE[opponent].text;

  const modes = modesFor(opponent);
  // A mode this opponent can't play falls back to the first one that can.
  const mode = modes.find((m) => m.id === modeId) ?? modes[0];
  const versusCpu = opponent === "cpu" && mode.kind === "1v1";
  const cpuRatings = useCpuRatings(versusCpu ? mode.id : null);
  const lockOf = (id: string) => unlocks.modes?.find((x) => x.id === id && !x.unlocked) ?? null;
  const lock = lockOf(mode.id);
  const friend = useFriendGame(mode);
  const canPlay = usePoolAccess();
  // A friend's group game picks its pool here too (The Cut: random is a new pool each round).
  const showPool = (mode.kind === "1v1" && opponent !== "online") || (opponent === "friend" && mode.kind === "Group");
  const copy = startCopy(opponent, mode);
  const note = copy.note;
  // With friends: what the button sends (a challenge, invites, or a game to share the link to).
  const cta =
    opponent !== "friend"
      ? copy.cta
      : friend.invitees.length === 0
        ? "Create"
        : friend.maxInvites === 1
          ? `Challenge ${friend.invitees[0].display_name}`
          : `Invite ${friend.invitees.length} & set up`;
  const needsSignIn = !user && (opponent === "friend" || opponent === "online" || mode.kind === "Group");
  const puzzleDays = usePuzzleDays();
  const puzzleDone = mode.kind === "Puzzle" ? puzzleDays[mode.id] : null;

  function pickMode(id: string) {
    setModeId(id);
    setBoard("mode");
    online.clearError();
  }

  function start() {
    if (needsSignIn) return void signInWithGoogle();
    if (opponent === "online") {
      const lobby = onlineLobbyOf(mode.id);
      if (lobby) void online.joinLobby(lobby);
      else void online.playOnline(mode.id);
      return;
    }
    // Straight into the game, not the mode's own start screen.
    if (opponent === "solo") return router.push(withGo(mode.href));
    if (opponent === "friend") return void startWithFriends();
    // Group modes vs CPUs start straight away, no rules page first.
    const vsCpus = vsCpusAction(mode.id);
    if (vsCpus) return void startVsCpus(vsCpus);
    // A Random level is picked as you start.
    const tier = level === "random" ? CPU_TIER_IDS[Math.floor(Math.random() * CPU_TIER_IDS.length)] : level;
    router.push(cpuStartHref(mode, category, tier));
  }

  /** Makes the friend game here (invites sent with it) and opens it. */
  async function startWithFriends() {
    setStarting(true);
    setStartError(null);
    const res = await friend.create(category, canPlay);
    if (!res.ok) {
      setStartError(res.error);
      setStarting(false);
      return;
    }
    router.push(res.path);
  }

  async function startVsCpus(body: NonNullable<ReturnType<typeof vsCpusAction>>) {
    setStarting(true);
    setStartError(null);
    const res = await groupAction(body);
    if (!res.ok) {
      setStartError(res.error);
      setStarting(false);
      return;
    }
    // Straight into the game (The Cut opens its first round).
    router.push(withGo(`/group/${res.data.id as string}`));
  }

  // After the mode's name in the footer: "vs CPU · Starter".
  const summary = [
    OPPONENT_WORDS[opponent],
    versusCpu ? (level === "random" ? "Random level" : DIFFICULTY_LABELS[level]) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col gap-6">
      {/* Wide: the steps on the left; your games (Online), then settings and standings on the
          right, those two staying in view. A phone: your games first, then the steps. */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[auto_1fr]">
        {opponent === "online" && (
          <div className="flex min-w-0 flex-col gap-6 empty:hidden lg:col-start-2 lg:row-start-1">
            <PendingChallenges />
            <YourGames scope="all" hideWhenEmpty />
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Step n={1} title="Play against">
            <OpponentPicker
              value={opponent}
              onChange={(o) => {
                setOpponent(o);
                online.clearError();
                // Kept in the address, so going back (from a game, say) returns to the same view.
                const next = new URLSearchParams(params.toString());
                next.set("vs", o);
                router.replace(`?${next.toString()}`, { scroll: false });
              }}
            />
          </Step>
          <Step n={2} title="Mode">
            <NewGameModeList
              opponent={opponent}
              value={mode.id}
              onChange={pickMode}
              lockOf={lockOf}
              aside={(m) => (
                <>
                  {opponent === "solo" && puzzleDays[m.id] && <PuzzleDoneMark />}
                  {ratings && <ModeTileRating ratings={ratings} places={places} modeId={m.id} tone={tone} />}
                </>
              )}
            />
          </Step>
          {opponent === "online" && <OpenGames />}
        </div>

        <div
          className={`flex min-w-0 flex-col gap-6 lg:sticky lg:top-4 lg:col-start-2 lg:self-start ${
            opponent === "online" ? "lg:row-start-2" : "lg:row-span-2 lg:row-start-1"
          }`}
        >
          <Step n={3} title="Settings">
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
              <p className="flex items-center gap-2 text-lg font-extrabold text-ink">
                <EmojiIcon emoji={mode.emoji} style={{ color: mode.color }} />
                <ModeName size="lg" kind={mode.kind}>
                  {mode.name}
                </ModeName>
              </p>
              {lock ? (
                <>
                  <ModeUnlockActions status={lock} buy={unlocks.buy} compact />
                  <ShopLink tab="modes" label="See every mode and its price in the Shop" />
                </>
              ) : (
                <>
                  {showPool && (
                    <PoolPicker
                      category={category}
                      setCategory={setCategory}
                      minPlayers={mode.kind === "Group" ? friend.poolPlayers : poolPlayersNeeded(mode.id)}
                      randomNote={
                        friend.gauntlet ? "A different random pool every round, the same for everyone" : undefined
                      }
                    />
                  )}
                  {opponent === "friend" && user && <FriendSettings setup={friend} meId={user.id} />}
                  {versusCpu && <CpuLevelSlider level={level} onChange={setLevel} ratings={cpuRatings} />}
                  <p className="text-sm leading-relaxed text-ink-body">{note}</p>
                  {puzzleDone && (
                    <p className="rounded-xl border border-line bg-panel/40 px-3 py-2 text-sm text-ink-body">
                      <Icon name="check" className="text-lime-400" /> Done today:{" "}
                      <span className="font-bold text-ink">{puzzleDone}</span>
                    </p>
                  )}
                  {user && <ModeRatingLine mode={mode} ratings={ratings} tone={tone} />}
                  {opponent === "online" && <OnlineSettings mode={mode} />}
                </>
              )}
            </div>
          </Step>

          {opponent === "friend" && (
            <section className="rounded-2xl border border-line bg-surface p-4">
              <JoinByCode />
            </section>
          )}

          <section aria-labelledby="standings-h" className="rounded-2xl border border-line bg-surface p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 id="standings-h" className="text-sm font-extrabold text-ink">
                Standings
              </h2>
              <div role="tablist" className="flex rounded-full border border-line p-0.5 text-xs font-bold">
                {(["mode", "all"] as const).map((b) => (
                  <button
                    key={b}
                    role="tab"
                    aria-selected={board === b}
                    onClick={() => setBoard(b)}
                    className={`min-h-8 rounded-full px-3 transition ${
                      board === b ? "bg-panel-raised text-ink" : "text-ink-muted hover:text-ink-soft"
                    }`}
                  >
                    {b === "mode" ? "This mode" : "All modes"}
                  </button>
                ))}
              </div>
            </div>
            {board === "mode" ? <ModeStandings modeId={mode.id} /> : <AllModesBoard modes={modes} onPick={pickMode} />}
          </section>
        </div>
      </div>

      <div
        className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-panel-deep/95 px-4 pt-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border"
        // Clear the phone's home bar.
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-ink">
              <ModeName kind={mode.kind}>{mode.name}</ModeName>
              {summary && ` · ${summary}`}
            </p>
            {(online.error ?? startError) && (
              <p className="text-xs font-semibold text-danger">{online.error ?? startError}</p>
            )}
          </div>
          <button
            onClick={start}
            disabled={!!lock || online.finding || starting}
            className={`inline-flex min-h-12 items-center gap-2 rounded-2xl px-7 text-[17px] font-extrabold transition disabled:opacity-50 ${OPPONENT_TONE[opponent].button}`}
          >
            <Icon name={opponent === "online" ? "public" : "play_arrow"} />
            {online.finding
              ? "Finding…"
              : starting
                ? "Starting…"
                : needsSignIn
                  ? "Sign in to play"
                  : puzzleDone
                    ? "See today's"
                    : cta}
          </button>
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <Eyebrow as="h2" className="text-ink-muted">
        {n} · {title}
      </Eyebrow>
      {children}
    </section>
  );
}
