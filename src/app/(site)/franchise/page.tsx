"use client";

import Eyebrow from "@/components/kit/Eyebrow";
import { refreshOnReturn } from "@/hooks/pollWhileVisible";
import { readCached, useIsoLayoutEffect, writeCached } from "@/hooks/useCachedState";
import Avatar from "@/components/ui/Avatar";
import RowHeader from "@/components/ui/RowHeader";
import Icon from "@/components/ui/Icon";
import { card, PageHeader, PageMain, SectionLabel } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useMyStyle } from "@/hooks/AchievementsContext";
import { parseStyle, wornCourt } from "@/domain/progression/cosmetics";
import {
  BOARD_SIZE,
  DAILY_MONEY,
  FRANCHISE_PLAYOFF_TEAMS,
  LATE_MONEY,
  START_MONEY,
  FRANCHISE_PRIZES,
  LOT_LIFE_HOURS,
  franchiseFacility,
  franchiseMonth,
  rosterScore,
  monthLabel,
  type FranchisePlayerView,
  type LotTier,
} from "@/domain/modes/franchise";
import { FACILITY_TIERS, GM_ROSTER_SIZE } from "@/domain/modes/fullGm";
import FranchiseMonthResults from "@/components/franchise/FranchiseMonthResults";
import FranchiseCoachLot from "@/components/franchise/FranchiseCoachLot";
import { coachById, type FranchiseCoachView } from "@/domain/modes/franchiseCoach";
import PrizeLine from "@/components/progression/PrizeLine";
import FranchiseRoster, { asFranchisePlayer } from "@/components/franchise/FranchiseRoster";
import { postAsUser } from "@/data/getAccessToken";
import type { Player } from "@/domain/types";
import { useCallback, useEffect, useMemo, useState } from "react";
import FranchiseLotCard from "@/components/franchise/FranchiseLotCard";
import CenturyCelebration from "@/components/franchise/CenturyCelebration";
import CenturyPower from "@/components/franchise/CenturyPower";

type FPlayer = FranchisePlayerView;
/** A lot on the board: a player, or (at most one at a time) a head coach. */
type Lot = {
  id: string;
  slot: number;
  startPrice: number;
  listedAt: string;
} & ({ tier: LotTier; player: FPlayer; coach?: undefined } | { tier: "coach"; coach: FCoach; player?: undefined });
type FCoach = FranchiseCoachView;
interface Team {
  userId: string;
  name: string;
  avatar: string | null;
  bot: boolean;
  /** In Triple Digits this month (reached 100 power). */
  century?: boolean;
  score: number;
  spent: number;
  /** Money left to spend. */
  money?: number;
  roster: FPlayer[];
  coach?: FCoach | null;
}
interface Me {
  joinedDay: number;
  daysShown: number;
  spent: number;
  money: number;
  score: number;
  roster: FPlayer[];
  coach?: FCoach | null;
}
interface Overview {
  month: string;
  monthName: string;
  day: number;
  days: number;
  endsAt: string;
  board: Lot[];
  league: Team[];
  /** Months already finished, newest first. */
  months: { month: string; champion: string | null }[];
  me?: Me;
}

const asPlayer = asFranchisePlayer;
const HOUR = 3600_000;

/** The board as shown: the head coach first, then the players in their spots. */
const coachFirst = (board: Lot[]): Lot[] => [...board].sort((a, b) => Number(!!b.coach) - Number(!!a.coach));

/** The Monthly Franchise: one live board, one 13-man team, a month to build it. */
export default function FranchisePage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const [data, setData] = useState<Overview | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; good: boolean } | null>(null);
  // Just joined Triple Digits (100 power): the celebration, with the prize.
  const [century, setCentury] = useState<{ power: number; coins: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState<string | null>(null);
  /** A finished month to look back at, or null for this month, live. */
  const [past, setPast] = useState<string | null>(null);

  // Last visit's board and team show at once (this browser, this month); the fresh ones replace them.
  const cacheKey = user ? `franchise:${user.id}` : "franchise:public";
  useIsoLayoutEffect(() => {
    const cached = readCached<Overview>(cacheKey);
    if (!cached || cached.month !== franchiseMonth()) return;
    setData((d) => d ?? cached);
    setMe((m) => m ?? cached.me ?? null);
  }, [cacheKey]);

  const load = useCallback(async () => {
    if (user) {
      const r = await postAsUser<Overview & { century?: { coins: number } | null }>("/api/franchise", {
        action: "view",
      });
      if (r.ok) {
        setData(r);
        setMe(r.me ?? null);
        if (r.century && r.me) setCentury({ power: r.me.score, coins: r.century.coins });
        setError(null);
        writeCached(`franchise:${user.id}`, r);
      } else setError(r.error);
      return;
    }
    const res = await fetch("/api/franchise").catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    if (res?.ok && body) {
      setData(body as Overview);
      setError(null);
      writeCached("franchise:public", body as Overview);
    } else setError((body as { error?: string } | null)?.error ?? "Couldn't load the board.");
  }, [user]);

  useEffect(() => {
    if (loading) return;
    void load();
    // Loads with the page and after each claim; coming back to the tab loads it again. No timer:
    // every load runs on Vercel (and tidies the board), and a lot someone else took just fails to claim.
    return refreshOnReturn(() => void load());
  }, [loading, load]);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, []);

  const myPlayers = useMemo(() => (me?.roster ?? []).map(asPlayer), [me]);

  async function claim(lot: Lot) {
    setBusy(lot.id);
    setToast(null);
    const r = await postAsUser<
      Overview & {
        claimed: {
          player: FPlayer | null;
          coach: FCoach | null;
          replaced?: FCoach | null;
          price: number;
          cut: FPlayer | null;
          after: number;
          /** He wouldn't have helped: bought only to take him off the board. */
          cycled?: boolean;
        };
        century?: { coins: number } | null;
      }
    >("/api/franchise", { action: "claim", lotId: lot.id });
    setBusy(null);
    if (r.ok) {
      setData(r);
      setMe(r.me ?? null);
      if (r.century && r.me) setCentury({ power: r.me.score, coins: r.century.coins });
      const c = r.claimed;
      setToast({
        good: true,
        text: c.cycled
          ? `Bought ${c.coach?.name ?? c.player?.name} for $${c.price}. He's off the board, and his spot has someone new.`
          : c.coach
            ? `Hired ${c.coach.name} for $${c.price}${c.replaced ? `. ${c.replaced.name} moves on` : ""}. Power ${c.after.toFixed(1)}.`
            : `Signed ${c.player?.name} for $${c.price}${c.cut ? `. ${c.cut.name} makes way` : ""}. Power ${c.after.toFixed(1)}.`,
      });
    } else {
      setToast({ good: false, text: r.error });
      void load();
    }
  }

  const rank = me && data ? data.league.findIndex((t) => t.userId === user?.id) + 1 : 0;
  const facility = franchiseFacility(me?.money ?? 0);
  const daysLeft = data ? Math.max(0, Math.ceil((new Date(data.endsAt).getTime() - now) / (24 * HOUR))) : 0;

  return (
    <PageMain>
      <PageHeader
        title="Monthly Franchise"
        subtitle={
          data
            ? `${data.monthName} · day ${data.day} of ${data.days} · the top 8 play for the title in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`
            : "One live board, one 13-man team, a month to build it."
        }
      />

      {error && (
        <p className="rounded-xl border border-red-900/60 bg-red-950/30 px-4 py-3 text-sm text-red-300">{error}</p>
      )}

      {data && data.months.length > 0 && (
        <MonthTabs live={data.monthName} months={data.months} value={past} onChange={setPast} />
      )}

      {past ? (
        <FranchiseMonthResults month={past} />
      ) : (
        <>
          {data && data.day <= JUST_FINISHED_DAYS && data.months[0] && (
            <button
              type="button"
              onClick={() => setPast(data.months[0].month)}
              className={`${card} flex items-center gap-3 border-brand-700 bg-brand-tint p-4 text-left hover:border-brand-500`}
            >
              <Icon name="trophy" className="text-2xl text-brand-400" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-white">
                  {data.months[0].champion
                    ? `${data.months[0].champion} won ${monthLabel(data.months[0].month)}`
                    : `${monthLabel(data.months[0].month)} is final`}
                </span>
                <span className="block text-xs text-neutral-400">
                  See the playoffs, every series and every team&rsquo;s final roster.
                </span>
              </span>
              <Icon name="arrow_forward" className="text-neutral-400" />
            </button>
          )}

          {/* Your front office */}
          <section aria-labelledby="office-h" className={`${card} flex flex-col gap-3 p-4 sm:p-5`}>
            <SectionLabel id="office-h">Your front office</SectionLabel>
            {!user && !loading ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-neutral-300">
                  Sign in to get $50 and start claiming. Every day you come back adds ${DAILY_MONEY}.
                </p>
                <button
                  onClick={() => void signInWithGoogle()}
                  className="min-h-11 rounded-xl bg-brand-500 px-4 text-sm font-bold text-neutral-950 hover:bg-brand-400"
                >
                  Sign in with Google
                </button>
              </div>
            ) : me ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat
                  label="Money"
                  value={`$${me.money}`}
                  sub={`+$${DAILY_MONEY} each day you come back · $${me.spent} spent`}
                />
                <Stat
                  label="Power"
                  value={<CenturyPower power={me.score} />}
                  sub={`roster ${rosterScore(myPlayers, data?.month, coachById(me.coach?.id)).toFixed(1)} + facilities ${facility.now.bonus}`}
                />
                <Stat
                  label="Facilities"
                  value={facility.now.bonus > 0 ? `+${facility.now.bonus}` : "None"}
                  sub={
                    facility.next
                      ? `${facility.now.bonus > 0 ? facility.now.name : "Unspent money builds them"} · next +${facility.next.bonus} at $${facility.next.min} left`
                      : `${facility.now.name}, the top tier`
                  }
                />
                <Stat
                  label="Power ranking"
                  value={rank > 0 ? `#${rank}` : "—"}
                  sub={rank > 0 && rank <= 8 ? "in a playoff spot" : "top 8 make the playoffs"}
                />
              </div>
            ) : (
              <div className="h-16 animate-pulse rounded-lg bg-neutral-900" />
            )}
            {century && (
              <CenturyCelebration power={century.power} coins={century.coins} onClose={() => setCentury(null)} />
            )}
            {toast && (
              <p
                role="status"
                className={`rounded-lg px-3 py-2 text-sm ${toast.good ? "bg-emerald-950/40 text-emerald-300" : "bg-red-950/40 text-red-300"}`}
              >
                {toast.text}
              </p>
            )}
          </section>

          {/* The board */}
          <section aria-labelledby="board-h" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <SectionLabel id="board-h">The board</SectionLabel>
              <p className="text-xs text-neutral-400">
                A head coach is always up. Prices drop at random times. Each player and coach leaves at a random time{" "}
                {LOT_LIFE_HOURS.min / 24} to {LOT_LIFE_HOURS.max / 24} days after he&rsquo;s listed. Claimed ones are
                replaced right away.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-5">
              {(data?.board ? coachFirst(data.board) : Array.from({ length: BOARD_SIZE }, () => null)).map((lot, i) =>
                lot?.coach ? (
                  <FranchiseCoachLot
                    key={lot.id}
                    lot={lot}
                    now={now}
                    me={me}
                    myPlayers={myPlayers}
                    month={data?.month}
                    busy={busy === lot.id}
                    signedIn={!!user}
                    onHire={() => void claim(lot)}
                  />
                ) : lot ? (
                  <FranchiseLotCard
                    key={lot.id}
                    lot={lot}
                    now={now}
                    me={me}
                    myPlayers={myPlayers}
                    month={data?.month}
                    busy={busy === lot.id}
                    signedIn={!!user}
                    onClaim={() => void claim(lot)}
                  />
                ) : (
                  <div key={i} className={`${card} h-[214px] animate-pulse`} />
                ),
              )}
            </div>
          </section>

          {me && <RosterCard players={myPlayers} paid={me.roster} coach={me.coach} month={data?.month} />}

          {/* The league */}
          <section aria-labelledby="league-h" className={`${card} flex flex-col gap-2 p-4 sm:p-5`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <SectionLabel id="league-h">Power rankings</SectionLabel>
              <p className="text-xs text-neutral-400">
                Power, straight up, with each team&rsquo;s money left. The top {FRANCHISE_PLAYOFF_TEAMS} make the
                playoffs.
              </p>
            </div>
            <PrizeLine
              prizes={FRANCHISE_PRIZES}
              when="when the month ends"
              note={`Paid by how far you go in the playoffs; the top ${FRANCHISE_PLAYOFF_TEAMS} get in.`}
            />
            {data && data.league.length === 0 && (
              <p className="text-sm text-neutral-400">Nobody has signed anyone yet.</p>
            )}
            <ol className="flex flex-col">
              {(data?.league ?? []).map((t, i) => (
                <li key={t.userId} className="border-b border-neutral-900 last:border-0">
                  <button
                    onClick={() => setOpen(open === t.userId ? null : t.userId)}
                    aria-expanded={open === t.userId}
                    className={`relative flex min-h-12 w-full items-center gap-3 overflow-hidden rounded-lg py-2 pr-1 text-left ${t.userId === user?.id ? "text-brand-300" : "text-white"}`}
                  >
                    <RowHeader style={t.avatar} />
                    <span
                      className={`relative w-7 text-right font-num text-sm ${i < FRANCHISE_PLAYOFF_TEAMS ? "font-bold text-brand-400" : "text-neutral-500"}`}
                    >
                      {i + 1}
                    </span>
                    <Avatar name={t.name} url={t.avatar} size={28} className="relative" />
                    <span className="relative flex min-w-0 flex-1 items-center gap-1.5">
                      <span className="truncate text-sm font-semibold">{t.name}</span>
                    </span>
                    <span className="relative text-right text-xs text-neutral-400">
                      <span className="hidden sm:inline">{t.roster.length} of 13 · </span>
                      <span className="font-money text-emerald-400">${t.money ?? 0}</span>
                      <span className="hidden sm:inline"> left</span>
                    </span>
                    <CenturyPower power={t.score} className="relative w-14 text-right font-power text-sm font-bold" />
                    <Icon
                      name={open === t.userId ? "keyboard_arrow_up" : "keyboard_arrow_down"}
                      className="relative text-neutral-500"
                    />
                  </button>
                  {open === t.userId && (
                    <div className="pb-3 sm:pl-10">
                      {t.roster.length === 0 && !t.coach ? (
                        <p className="text-xs text-neutral-500">No signings yet.</p>
                      ) : (
                        <FranchiseRoster
                          players={t.roster.map(asPlayer)}
                          paid={t.roster}
                          coach={t.coach}
                          court={wornCourt(parseStyle(t.avatar))}
                        />
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </>
      )}

      <section aria-labelledby="how-h" className={`${card} flex flex-col gap-3 p-[18px]`}>
        <SectionLabel id="how-h">How it works</SectionLabel>
        <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {HOW_IT_WORKS.map((rule, i) => (
            <li key={rule.title} className="flex gap-3">
              <span className="w-5 shrink-0 pt-0.5 font-num text-xs font-bold text-brand-400">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-white">{rule.title}</span>
                <span className="block text-sm leading-relaxed text-neutral-400">{rule.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </PageMain>
  );
}

const [GYM, CAMPUS] = [FACILITY_TIERS[1], FACILITY_TIERS[FACILITY_TIERS.length - 1]];

/** The rules under the board, one short rule each (the numbers from src/domain/modes/franchise). */
const HOW_IT_WORKS: { title: string; text: string }[] = [
  {
    title: "Your money",
    text: `You start with $${START_MONEY}, and each day you come back adds $${DAILY_MONEY}. Join late and you start with $${LATE_MONEY} more for each day already gone.`,
  },
  {
    title: "Claiming players",
    text: "Claim anyone you can afford, as often as you like. The same player can be on many teams. Buy someone who wouldn’t help you and he leaves the board, so nobody else gets him; a new player takes his spot.",
  },
  {
    title: `Your ${GM_ROSTER_SIZE}`,
    text: `Scored like Full GM: starters, your Star and Co-Stars count most, and empty spots play as minimum contracts. With ${GM_ROSTER_SIZE} signed, a new player replaces whoever your team misses least.`,
  },
  {
    title: "Your head coach",
    text: `The ${GM_ROSTER_SIZE + 1}th spot. His style lifts part of the roster (the guards, the wings, the bigs, the bench, your Star, or all five starters at half) by +1 to +4, more for a better coach. Hiring a new one replaces him.`,
  },
  {
    title: "Facilities",
    text: `Money you don’t spend builds them, as in Full GM: $${GYM.min} left is a ${GYM.name} (+${GYM.bonus}), up to an ${CAMPUS.name} at $${CAMPUS.min} (+${CAMPUS.bonus}). They count in the playoffs too.`,
  },
  {
    title: "The playoffs",
    text: `At the end of the month the top ${FRANCHISE_PLAYOFF_TEAMS} play a bracket of best-of-seven series.`,
  },
];

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-[14px] border border-neutral-800 bg-[#0f0f0f] px-3 py-2.5">
      <Eyebrow size="sm" className="text-neutral-500">
        {label}
      </Eyebrow>
      <p className="font-bignum text-xl font-bold text-white">{value}</p>
      {sub && <p className="text-2xs text-neutral-400">{sub}</p>}
    </div>
  );
}

function RosterCard({
  players,
  paid,
  coach,
  month,
}: {
  players: Player[];
  paid: FPlayer[];
  coach?: FCoach | null;
  month: string | undefined;
}) {
  const style = useMyStyle();
  return (
    <section aria-labelledby="roster-h" className={`${card} flex flex-col gap-3 p-4 sm:p-5`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <SectionLabel id="roster-h">Your roster</SectionLabel>
        <p className="text-xs text-neutral-400">
          {players.length} of 13 signed{coach ? " and a coach" : ""} · roster{" "}
          {rosterScore(players, month, coachById(coach?.id)).toFixed(1)} · each spot&rsquo;s weight shown: ⭐ Star ×2,
          🌟 Co-Stars ×1.5
        </p>
      </div>
      <FranchiseRoster players={players} paid={paid} coach={coach} month={month} court={wornCourt(style)} />
    </section>
  );
}

/** How many days into a month the last one's result is pinned to the top. */
const JUST_FINISHED_DAYS = 7;

/** This month (live) and every finished month. */
function MonthTabs({
  live,
  months,
  value,
  onChange,
}: {
  live: string;
  months: { month: string; champion: string | null }[];
  value: string | null;
  onChange: (month: string | null) => void;
}) {
  const tab = (on: boolean) =>
    `inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-bold transition ${
      on
        ? "border-brand-500 bg-brand-selected text-white"
        : "border-neutral-800 text-neutral-400 hover:border-neutral-600"
    }`;
  return (
    <div role="group" aria-label="Month" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      <button
        type="button"
        aria-pressed={value === null}
        onClick={() => onChange(null)}
        className={tab(value === null)}
      >
        <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden /> {live} · live
      </button>
      {months.map((m) => (
        <button
          key={m.month}
          type="button"
          aria-pressed={value === m.month}
          onClick={() => onChange(m.month)}
          className={tab(value === m.month)}
        >
          <Icon name="trophy" className="text-brand-400" /> {monthLabel(m.month)}
        </button>
      ))}
    </div>
  );
}
