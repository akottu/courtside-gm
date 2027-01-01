"use client";

import { SOCIAL_LINKS } from "@/content/site";
import { HomeBuiltAtProvider, HomeSeedProvider } from "./HomeSeed";
import type { HomeSeed } from "@/data/homeLoaders";
import Link from "next/link";
import DailyThemeCard from "@/components/progression/DailyThemeCard";
import DevNotesLink from "@/components/site/DevNotesLink";
import GlobalChat from "@/components/social/GlobalChat";
import MuteButton from "@/components/ui/MuteButton";
import BrandIcon from "@/components/ui/BrandIcon";
import StreakAndMissions from "@/components/progression/StreakAndMissions";
import WeeklyChallenge from "@/components/progression/WeeklyChallenge";
import PlayCard from "./PlayCard";
import TrailerSlot from "./TrailerSlot";
import WeeklyFeatures from "./WeeklyFeatures";
import FranchiseCard from "./FranchiseCard";
import { standingsPartners, type HomeBoard } from "./standingsPartners";
import TodaysPuzzles from "./TodaysPuzzles";
import ModeOfTheWeekCard from "@/components/progression/ModeOfTheWeekCard";
import YourMoveCard, { useYourMoves } from "./YourMoveCard";
import { PageMain } from "@/components/ui";
import { useAuth } from "@/hooks/AuthContext";
import { useFirstVisit } from "@/hooks/useFirstVisit";
import { useState } from "react";
import { ROSTER_SIZE, STARTING_BUDGET } from "@/domain/types";
import { SERIES_GAMES } from "@/domain/simulation/simulation";

const STEPS = [
  ["Bid blind", "Each player goes to the higher secret bid."],
  ["Build five", "Fill PG to C; out of position costs rating."],
  ["Win the series", `Best of ${SERIES_GAMES}, with a box score.`],
];

/**
 * Home: one Play button that repeats your last game, today's challenges and
 * missions, then the newest trailer and the featured GM beside last week's
 * featured games and team of the week. Anything waiting on you sits on top.
 */
export default function HomePage({
  seed = null,
  builtAt = null,
}: {
  seed?: HomeSeed | null;
  /** When the server built this page (ms): the cards' "today" until the browser takes over. */
  builtAt?: number | null;
}) {
  const { user, loading, enabled } = useAuth();
  const { moves } = useYourMoves();
  // A guest's first visit goes straight into a first draft instead (src/domain/draft/firstDraft).
  useFirstVisit();
  // Two cards a row: side by side, a row's two standings open and close together so their rows line up.
  // Stacked on a phone, each card opens on its own. The weekly cards need accounts; without them the daily
  // draft sits beside the Franchise, so the pairs follow the cards actually shown.
  const [open, setOpen] = useState<Record<HomeBoard, boolean>>({
    daily: false,
    mode: false,
    weekly: false,
    franchise: false,
  });
  const partners = standingsPartners(enabled ? ["daily", "mode", "weekly", "franchise"] : ["daily", "franchise"]);
  const toggleStandings = (which: HomeBoard) =>
    setOpen((o) => {
      const next = !o[which];
      const partner = partners[which];
      const sideBySide = typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
      return sideBySide && partner ? { ...o, [which]: next, [partner]: next } : { ...o, [which]: next };
    });

  return (
    <HomeSeedProvider value={seed}>
      <HomeBuiltAtProvider value={builtAt}>
        <PageMain className="gap-7 pt-7">
          {!loading && !user ? (
            <section className="flex flex-col gap-4">
              <h1 className="font-title text-[28px] leading-[1.05] text-white sm:text-[44px]">
                Draft your squad.
                <br />
                <span className="text-brand-500">Outsmart the market.</span>
              </h1>
              <p className="max-w-[60ch] text-base text-neutral-300">
                Blind-bid on NBA legends with a ${STARTING_BUDGET} budget, build a {ROSTER_SIZE}-man roster, then sim a
                best-of-{SERIES_GAMES} series. A draft takes about five minutes.
              </p>
              <ol className="grid gap-2.5 sm:grid-cols-3">
                {STEPS.map(([title, text], i) => (
                  <li key={title} className="rounded-2xl border border-neutral-800 bg-surface px-4 py-3">
                    <p className="text-sm font-bold text-white">
                      <span className="font-num text-brand-400">{i + 1}</span> · {title}
                    </p>
                    <p className="mt-0.5 text-[13px] text-neutral-400">{text}</p>
                  </li>
                ))}
              </ol>
            </section>
          ) : (
            // One small centered line at every width: the line is about 24em wide in the title face (Bungee), so the
            // size is the page's width (less its padding) over 25, up to 26px on wide screens.
            <h1 className="whitespace-nowrap text-center text-[clamp(12px,calc((100vw-40px)/25),26px)] leading-tight text-white">
              Draft your squad. <span className="text-brand-500">Outsmart the market.</span>
            </h1>
          )}

          <YourMoveCard moves={moves} />

          <PlayCard />

          <section aria-labelledby="today-h" className="flex flex-col gap-3">
            <h2 id="today-h" className="sr-only">
              Today
            </h2>
            {/* One grid, so a card that isn't shown (the weekly ones when sign-in is off) leaves no gap: the
                rest pack two to a row, the daily draft beside The Franchise. */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-y-2.5">
              <DailyThemeCard expanded={open.daily} onToggle={() => toggleStandings("daily")} />
              <ModeOfTheWeekCard expanded={open.mode} onToggle={() => toggleStandings("mode")} />
              <WeeklyChallenge expanded={open.weekly} onToggle={() => toggleStandings("weekly")} />
              <FranchiseCard expanded={open.franchise} onToggle={() => toggleStandings("franchise")} />
            </div>
            <TodaysPuzzles />
            <StreakAndMissions />
          </section>

          {/* The newest trailer, then last week's features. On wide screens the features sit beside the trailer
              and end flush with it: the trailer sets the row's height and the three cards share it. */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <TrailerSlot />
            <div className="relative min-w-0">
              <WeeklyFeatures className="md:absolute md:inset-0" />
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-neutral-400">
            <nav aria-label="About" className="flex flex-wrap items-center gap-x-4 gap-y-1 font-tab font-semibold">
              <Link href="/how-to-play" className="transition hover:text-brand-400">
                How to play
              </Link>
              <Link href="/privacy" className="transition hover:text-brand-400">
                Privacy
              </Link>
              <Link href="/terms" className="transition hover:text-brand-400">
                Terms
              </Link>
            </nav>
            <span className="flex items-center gap-2">
              {/* Instagram and YouTube as round buttons beside the sound one. */}
              {SOCIAL_LINKS.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={s.label}
                  aria-label={s.label}
                  className="rounded-full border border-neutral-800 px-3 py-2 text-xs text-neutral-400 transition hover:border-neutral-600 hover:text-neutral-300"
                >
                  <BrandIcon name={s.icon} />
                </a>
              ))}
              <MuteButton />
              <DevNotesLink />
            </span>
          </footer>
        </PageMain>
        <GlobalChat />
      </HomeBuiltAtProvider>
    </HomeSeedProvider>
  );
}
