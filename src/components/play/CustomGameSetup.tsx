"use client";

import { IconText } from "@/components/ui/Icon";
import { PoolLabel } from "@/components/ui/TeamBadge";
import { btnPrimary } from "@/components/ui";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Avatar from "@/components/ui/Avatar";
import ModePicker, {
  GAUNTLET_CHOICE,
  isGroupChoice,
  ROOM_CHOICE,
  SEALED_CHOICE,
  TAG_CHOICE,
  type ModeChoice,
} from "./ModePicker";
import PoolPicker from "./PoolPicker";
import { Chips, Choice, Label } from "./SetupControls";
import { useAuth } from "@/hooks/AuthContext";
import { CPU_TIER_IDS, type CpuDifficulty } from "@/domain/cpu/cpu";
import { groupAction } from "@/hooks/groupClient";
import { matchAction } from "@/hooks/matchClient";
import {
  DEFAULT_GAUNTLET_ROUND_HOURS,
  GAUNTLET_ROUND_HOURS_OPTIONS,
  isGauntletRoundHours,
  roundHoursLabel,
} from "@/domain/pvp/groupGauntlet";
import { gameMode, isGameMode } from "@/domain/modes/modes";
import { GROUP_MIN, ROOM_MIN } from "@/domain/pvp/groupDraft";
import { TAG_TEAM_COUNT } from "@/domain/pvp/tagTeam";
import { pickRandomPool } from "@/domain/players/randomPool";
import { isPoolUnlocked } from "@/domain/progression/poolUnlocks";
import { useCoins } from "@/hooks/useCoins";
import { useWins } from "@/hooks/useWins";
import PlayerSearch from "@/components/social/PlayerSearch";
import { useProfileSummary } from "@/hooks/usePublicProfile";

type Opponent = "link" | "player" | "cpu";
type Bidding = "rounds" | "sealed";

// Custom Game remembers its own choices, separate from Online.
const CACHE_KEY = "csgm:custom-settings";

interface Saved {
  mode: ModeChoice;
  opponent: Opponent;
  difficulty: CpuDifficulty;
  groupSize: number;
  gauntletHours: number;
  bidding: Bidding;
  category: string;
}

function load(): Partial<Saved> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? "{}") as Partial<Saved>;
  } catch {
    return {};
  }
}

const TIER_NAMES: Record<string, string> = {
  rookie: "Rookie",
  pro: "Pro",
  starter: "Starter",
  "all-star": "All-Star",
  superstar: "All-NBA",
  "hall-of-fame": "HOF",
  legend: "Legend",
};

interface Target {
  id: string;
  display_name: string;
  avatar_url: string | null;
  username?: string | null;
}

/** Where a CPU game of each mode is played (they're the single-player screens). */
function cpuRoute(mode: string, category: string, difficulty: CpuDifficulty): string {
  const q = `?category=${encodeURIComponent(category)}&diff=${difficulty}&from=custom`;
  if (mode === "xfactor") return `/x-factor${q}`;
  return mode === "standard" ? `/draft${q}` : `/${mode}${q}`;
}

/**
 * Custom Game: every setting in one place. Mode first (Playoff Run is the
 * group game), then who you're playing (anyone with the link, a specific
 * player you challenge, or a CPU at any difficulty), group size, bidding
 * style, and any pool you've unlocked. Games are async (a day a move). Games against
 * people are rated by mode (groups aren't rated yet); games against a CPU
 * are practice.
 */
export default function CustomGameSetup({ aside }: { aside?: React.ReactNode } = {}) {
  const router = useRouter();
  const params = useSearchParams();
  const { loading, user, signInWithGoogle } = useAuth();
  const { wins } = useWins();
  const { purchasedPools, unlockedPools } = useCoins();
  const [saved] = useState(load);
  const savedMode =
    (saved.mode && isGroupChoice(saved.mode)) || (isGameMode(saved.mode) && gameMode(saved.mode).available)
      ? saved.mode
      : "standard";
  // ?mode=gauntlet (and any other mode id) preselects the mode, e.g. from the home page's Gauntlet card.
  const urlMode = params.get("mode") as ModeChoice | null;
  const fromUrl =
    urlMode && (isGroupChoice(urlMode) || (isGameMode(urlMode) && gameMode(urlMode).available)) ? urlMode : null;
  const [mode, setMode] = useState<ModeChoice>(fromUrl ?? savedMode ?? "standard");
  // ?opponent=cpu (the home page's "Change mode, pool or CPU") starts on the CPU.
  const [opponent, setOpponent] = useState<Opponent>(
    params.get("opponent") === "cpu" ? "cpu" : (saved.opponent ?? "link"),
  );
  const [difficulty, setDifficulty] = useState<CpuDifficulty>(saved.difficulty ?? "starter");
  const [chosenSize, setGroupSize] = useState(saved.groupSize ?? 4);
  const [gauntletHours, setGauntletHours] = useState<number>(
    isGauntletRoundHours(saved.gauntletHours) ? saved.gauntletHours : DEFAULT_GAUNTLET_ROUND_HOURS,
  );
  const [bidding, setBidding] = useState<Bidding>(saved.bidding ?? "rounds");
  // ?category= (from the New game screen) preselects the pool.
  const [category, setCategory] = useState<string>(params.get("category") ?? saved.category ?? "random");
  const [target, setTarget] = useState<Target | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Arriving from a profile's or friend's Challenge button: ?challenge=<user id>.
  const challengeId = params.get("challenge");
  const challenged = useProfileSummary(challengeId);
  useEffect(() => {
    if (!challenged) return;
    setTarget(challenged);
    setOpponent("player");
    setMode((m) => (isGroupChoice(m) ? "standard" : m));
  }, [challenged]);

  if (loading) return null;
  if (!user) {
    return (
      <div className="flex w-full flex-col gap-4 rounded-[22px] border border-brand-700 bg-brand-tint p-5 text-center sm:p-6">
        <p className="text-[15px] text-neutral-200">
          Sign in to set up a custom game against a friend or a GM you pick.
        </p>
        <button onClick={() => void signInWithGoogle()} className={`${btnPrimary} mx-auto`}>
          Sign in to play
        </button>
        <p className="text-sm text-neutral-400">
          Just want to practice?{" "}
          <a href="/play/cpu" className="font-semibold text-brand-400">
            Play the CPU
          </a>
          , no sign-in needed.
        </p>
        {aside && <div className="mx-auto w-full max-w-sm border-t border-[#3a2a0a] pt-4 text-left">{aside}</div>}
      </div>
    );
  }

  const isGroup = isGroupChoice(mode);
  // Read the Room needs 3 GMs at least: a smaller size chosen for another mode counts as 3 here.
  const groupSize = mode === ROOM_CHOICE ? Math.max(ROOM_MIN, chosenSize) : chosenSize;
  const isGauntlet = mode === GAUNTLET_CHOICE;
  const groupName = isGauntlet
    ? "The Cut"
    : mode === SEALED_CHOICE
      ? "Sealed List"
      : mode === ROOM_CHOICE
        ? "Read the Room"
        : mode === TAG_CHOICE
          ? "Tag Team"
          : "Playoff Run";
  const def = isGroup ? null : gameMode(mode);
  const vsCpu = !isGroup && opponent === "cpu";
  // A Playoff Run drafts every GM from one pool; Gauntlet rounds are 1v1 drafts.
  // Tag Team draws one pool for two teams, however many GMs are on them.
  const tag = mode === TAG_CHOICE;
  const poolFor = tag ? TAG_TEAM_COUNT * 5 : groupSize * 5;
  const minPlayers = isGroup && !isGauntlet ? poolFor : (def?.poolSize ?? 10);
  // Sealed List (a group game) is only ever sealed lists, so there's no bidding style to pick.
  const sealedOnly = mode === SEALED_CHOICE;
  // Tag Team and Read the Room are one player at a time: teammates talk each one over, and the room is shown each bid.
  const canSeal = !sealedOnly && !tag && mode !== ROOM_CHOICE && ((isGroup && !isGauntlet) || (def?.sealed ?? false));
  // New games are always async (a day a move). Live games still work, and old
  // ones still show, but there aren't enough people on at once for a shot clock.
  const format = sealedOnly ? "sealed" : !isGauntlet && canSeal ? bidding : "rounds";

  function remember(next: Partial<Saved>) {
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          mode,
          opponent,
          difficulty,
          groupSize,
          gauntletHours,
          bidding,
          category,
          ...next,
        }),
      );
    } catch {
      /* storage unavailable */
    }
  }

  // A random pool is one this player can play (the server refuses the others).
  const canPlay = (poolId: string) => isPoolUnlocked(poolId, wins, purchasedPools, unlockedPools);

  async function create() {
    setError(null);
    if (!isGroup && opponent === "player" && !target) {
      setError("Pick who you're challenging first.");
      return;
    }
    const pool = category === "random" ? null : category;

    // vs CPU: the single-player screen for the mode, with your pool and tier.
    if (vsCpu && def) {
      router.push(cpuRoute(def.id, pool ?? pickRandomPool(def.poolSize, canPlay), difficulty));
      return;
    }

    setBusy(true);
    const result = isGroup
      ? await groupAction({
          op: "create",
          mode: isGauntlet ? "gauntlet" : mode === ROOM_CHOICE || mode === TAG_CHOICE ? mode : SEALED_CHOICE,
          hours: isGauntlet ? gauntletHours : undefined,
          // Gauntlet with no pool picked: a random pool each round.
          category: isGauntlet ? pool : (pool ?? pickRandomPool(poolFor, canPlay)),
          size: groupSize,
          visibility: "private",
          format,
          hostPlays: false,
        })
      : await matchAction({
          op: "create",
          mode: def!.id,
          category: pool,
          format,
          visibility: "private",
          inviteeId: opponent === "player" ? target?.id : undefined,
        });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(`/${isGroup ? "group" : "match"}/${result.data.id as string}`);
  }

  const ratedNote = isGroup
    ? `Rated as ${groupName} by where you finish among the people in it · fill empty seats with CPUs from the lobby`
    : vsCpu
      ? "Practice against the CPU · not rated"
      : `Rated as ${def!.name}`;

  const cta = busy
    ? "Creating…"
    : isGroup
      ? `Create ${groupName} & get invite link`
      : vsCpu
        ? `Play vs ${TIER_NAMES[difficulty]} CPU`
        : opponent === "player"
          ? target
            ? `Send challenge to ${target.display_name}`
            : "Send challenge"
          : "Create & get invite link";

  const modeName = isGroup ? groupName : def!.name;
  const summary: [string, React.ReactNode][] = [
    ["Mode", modeName],
    isGroup
      ? ["GMs", `${groupSize}`]
      : [
          "Opponent",
          opponent === "cpu"
            ? `CPU · ${TIER_NAMES[difficulty]}`
            : opponent === "player"
              ? target
                ? target.display_name
                : "Pick someone"
              : "Anyone with the link",
        ],
    ...(isGauntlet ? [["Each round", roundHoursLabel(gauntletHours)] as [string, React.ReactNode]] : []),
    ...(!vsCpu && !isGauntlet ? [["Pace", "Async · a day a move"] as [string, React.ReactNode]] : []),
    ...(!vsCpu && !isGauntlet && canSeal
      ? [["Bidding", bidding === "sealed" ? "Sealed list" : "Round by round"] as [string, React.ReactNode]]
      : []),
    [
      "Pool",
      <PoolLabel
        key="pool"
        id={category}
        name={category === "random" ? (isGauntlet ? "New pool each round" : "Random pool") : undefined}
      />,
    ],
  ];

  const step = (n: number, title: string, body: React.ReactNode) => (
    <section className="flex flex-col gap-3.5 rounded-[18px] border border-neutral-800 bg-surface p-4 sm:p-5">
      <h2 className="flex items-center gap-2.5 text-lg font-extrabold text-white">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-800 font-mono text-sm text-brand-400">
          {n}
        </span>
        {title}
      </h2>
      {body}
    </section>
  );

  return (
    <div className="flex w-full flex-col gap-6 text-left lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-col gap-4 lg:flex-[2]">
        {step(
          1,
          "Mode",
          <ModePicker
            value={mode}
            includeGroups
            onChange={(m) => {
              setMode(m);
              remember({ mode: m });
            }}
          />,
        )}

        {step(
          2,
          isGroup ? "Group" : "Opponent",
          isGroup ? (
            <>
              <Chips
                label={
                  isGauntlet
                    ? "How many GMs"
                    : tag
                      ? "How many GMs · split into two teams in the lobby"
                      : `How many GMs · pool of ${groupSize * 5}`
                }
                value={groupSize}
                options={[2, 3, 4, 5, 6, 7, 8].filter((n) => n >= (mode === ROOM_CHOICE ? ROOM_MIN : GROUP_MIN))}
                onChange={(n) => {
                  setGroupSize(n);
                  remember({ groupSize: n });
                }}
              />
              {isGauntlet && (
                <>
                  <Chips
                    label="Time to play each round"
                    value={gauntletHours}
                    options={[...GAUNTLET_ROUND_HOURS_OPTIONS]}
                    render={(h) => (h === 24 ? "1 day" : h === 1 ? "1 hour" : `${h} hours`)}
                    onChange={(h) => {
                      setGauntletHours(h);
                      remember({ gauntletHours: h });
                    }}
                  />
                  <p className="rounded-xl border border-teal-500/20 bg-teal-500/5 px-3.5 py-2.5 text-[13px] leading-relaxed text-neutral-300">
                    Last GM standing. Each round everyone drafts the same pool against the same CPU, and the lowest team
                    score is cut (tied for last, more money left survives). The CPU climbs from Rookie to Legend as the
                    field shrinks. A round moves on once everyone&rsquo;s played it, or after{" "}
                    {roundHoursLabel(gauntletHours)}.
                  </p>
                </>
              )}
            </>
          ) : (
            <>
              <Choice
                label="Who you're playing"
                value={opponent}
                onChange={(v) => {
                  setOpponent(v);
                  remember({ opponent: v });
                }}
                options={[
                  ["link", "Anyone with the link", "Rated · send it to a friend"],
                  ["player", "Challenge a GM", "Rated · they get notified"],
                  ["cpu", "A CPU", "Practice · Rookie to Legend"],
                ]}
              />
              {opponent === "player" && <ChallengeTarget target={target} onPick={setTarget} meId={user.id} />}
              {opponent === "cpu" && (
                <Chips
                  label="CPU difficulty"
                  value={difficulty}
                  options={CPU_TIER_IDS as unknown as CpuDifficulty[]}
                  render={(d) => TIER_NAMES[d] ?? d}
                  onChange={(d) => {
                    setDifficulty(d);
                    remember({ difficulty: d });
                  }}
                />
              )}
            </>
          ),
        )}

        {!vsCpu &&
          !isGauntlet &&
          canSeal &&
          step(
            3,
            "Bidding",
            <Choice
              label="Bidding"
              value={bidding}
              onChange={(v) => {
                setBidding(v);
                remember({ bidding: v });
              }}
              options={[
                ["rounds", "Round by round", "One player at a time"],
                ["sealed", "Sealed list", "Rank them all up front"],
              ]}
            />,
          )}

        {step(
          !vsCpu && !isGauntlet && canSeal ? 4 : 3,
          "Pool",
          <PoolPicker
            category={category}
            setCategory={(c) => {
              setCategory(c);
              remember({ category: c });
            }}
            minPlayers={minPlayers}
            randomNote={isGauntlet ? "A different random pool every round, the same for everyone" : undefined}
          />,
        )}
      </div>

      <aside
        aria-labelledby="sum-h"
        className="flex min-w-0 flex-col gap-1.5 rounded-[22px] border border-brand-700 bg-brand-tint p-5 lg:sticky lg:top-20 lg:flex-1"
      >
        <h2 id="sum-h" className="text-xs font-bold uppercase tracking-[0.16em] text-brand-400">
          Your game
        </h2>
        <dl className="flex flex-col">
          {summary.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3 border-b border-[#2a2008] py-2.5 text-sm">
              <dt className="text-neutral-400">{k}</dt>
              <dd className="min-w-0 truncate text-right font-bold text-white">{v}</dd>
            </div>
          ))}
        </dl>
        <button onClick={() => void create()} disabled={busy} className={`${btnPrimary} mt-3 min-h-14 text-base`}>
          {cta}
        </button>
        <p className="mt-1 text-center text-xs text-neutral-300">
          <IconText text={ratedNote} />
        </p>
        {error && <p className="text-xs text-red-400">{error}</p>}
        {aside && <div className="mt-3 border-t border-[#3a2a0a] pt-3.5">{aside}</div>}
      </aside>
    </div>
  );
}

/** Who you're challenging: a search until you pick someone, then their name. */
function ChallengeTarget({
  target,
  onPick,
  meId,
}: {
  target: Target | null;
  onPick: (t: Target | null) => void;
  meId: string;
}) {
  if (target) {
    return (
      <div>
        <Label>Challenging</Label>
        <div className="flex items-center gap-2.5 rounded-xl border border-brand-500/40 bg-brand-500/5 px-3 py-2">
          <Avatar name={target.display_name} url={target.avatar_url} size={28} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{target.display_name}</p>
            {target.username && <p className="truncate text-3xs text-neutral-500">@{target.username}</p>}
          </div>
          <button
            onClick={() => onPick(null)}
            className="shrink-0 text-xs font-semibold text-neutral-500 hover:text-white"
          >
            Change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Label>Who are you challenging?</Label>
      <PlayerSearch
        label="Search by name or username"
        placeholder="Search by name or username…"
        excludeId={meId}
        onPick={onPick}
        inputClassName="w-full rounded-xl border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-[16px] text-white placeholder-neutral-500 outline-none focus:border-brand-500/50"
      />
    </div>
  );
}
