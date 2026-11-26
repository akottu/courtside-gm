"use client";

import DailyThemeCard from "@/components/DailyThemeCard";
import DevNotesLink from "@/components/DevNotesLink";
import GlobalChat from "@/components/GlobalChat";
import Icon from "@/components/Icon";
import MuteButton from "@/components/MuteButton";
import OnboardingOverlay from "@/components/OnboardingOverlay";
import PlayersToday from "@/components/PlayersToday";
import SiteHeader from "@/components/SiteHeader";
import StreakAndMissions from "@/components/StreakAndMissions";
import WeeklyChallenge from "@/components/WeeklyChallenge";
import AlternativeModes from "@/components/AlternativeModes";
import OnlineNowCard from "@/components/home/OnlineNowCard";
import PlayCard from "@/components/home/PlayCard";
import FeaturedPlayer from "@/components/home/FeaturedPlayer";
import DailyPoll from "@/components/home/DailyPoll";
import YourMoveCard, { useYourMoves } from "@/components/home/YourMoveCard";
import { PageMain } from "@/components/ui";
import { useAuth } from "@/lib/AuthContext";
import { useState } from "react";

const STEPS = [
  ["Bid blind", "Each player goes to the higher secret bid."],
  ["Build five", "Fill PG to C; out of position costs rating."],
  ["Win the series", "Best of seven, with a box score."],
];

/**
 * Home: one Play button that repeats your last game, what's happening
 * online, today's challenges, and every mode. Anything waiting on you sits
 * on top.
 */
export default function HomePage() {
  const { user, loading } = useAuth();
  const { moves, online } = useYourMoves();
  // Side by side, the two standings open and close together so their rows line up.
  // Stacked on a phone, each card opens on its own.
  const [open, setOpen] = useState({ weekly: false, daily: false });
  const toggleStandings = (which: "weekly" | "daily") =>
    setOpen((o) => {
      const next = !o[which];
      const sideBySide = typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches;
      return sideBySide ? { weekly: next, daily: next } : { ...o, [which]: next };
    });

  return (
    <>
      <OnboardingOverlay />
      <SiteHeader />
      <PageMain className="gap-7 pt-7">
        {!loading && !user ? (
          <section className="flex flex-col gap-4">
            <h1 className="text-[34px] font-extrabold leading-tight tracking-tight text-white sm:text-[44px]">
              Draft your squad.
              <br />
              <span className="text-amber-500">Outsmart the market.</span>
            </h1>
            <p className="max-w-[60ch] text-base text-neutral-300">
              Blind-bid on NBA legends with a $25 budget, build a five-man roster, then sim a best-of-seven series. A
              draft takes about five minutes.
            </p>
            <ol className="grid gap-2.5 sm:grid-cols-3">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="rounded-2xl border border-neutral-800 bg-[#121212] px-4 py-3">
                  <p className="text-sm font-bold text-white">
                    <span className="font-mono text-amber-400">{i + 1}</span> · {title}
                  </p>
                  <p className="mt-0.5 text-[13px] text-neutral-400">{text}</p>
                </li>
              ))}
            </ol>
          </section>
        ) : (
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-[28px]">
              Draft your squad. <span className="text-amber-500">Outsmart the market.</span>
            </h1>
            <PlayersToday />
          </div>
        )}

        <YourMoveCard moves={moves} />

        {/* Player of the day and the daily poll: at the top on a wide screen, under Play on a phone. */}
        <div className="hidden gap-4 md:grid md:grid-cols-2">
          <FeaturedPlayer />
          <DailyPoll />
        </div>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
          <div className="flex min-w-0 lg:flex-[1.45]">
            <PlayCard />
          </div>
          <div className="flex min-w-0 lg:flex-1">
            <OnlineNowCard urgent={online} />
          </div>
        </div>

        <div className="grid gap-4 md:hidden">
          <FeaturedPlayer />
          <DailyPoll />
        </div>

        <section aria-labelledby="today-h" className="flex flex-col gap-3">
          <h2 id="today-h" className="text-[13px] font-bold uppercase tracking-[0.16em] text-neutral-400">
            Today
          </h2>
          <div className="grid gap-4 md:grid-cols-2 md:gap-y-2.5">
            <WeeklyChallenge expanded={open.weekly} onToggle={() => toggleStandings("weekly")} />
            <DailyThemeCard expanded={open.daily} onToggle={() => toggleStandings("daily")} />
          </div>
          <StreakAndMissions />
        </section>

        <AlternativeModes />

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-900 pt-3 text-[13px] text-neutral-400">
          <span className="inline-flex items-center gap-2">
            <Icon name="trending_up" /> Story Mode · coming soon
          </span>
          <span>$25 budget · 5 roster slots · blind bids · 7-game series</span>
          <span className="flex items-center gap-2">
            <MuteButton />
            <DevNotesLink />
          </span>
        </footer>
      </PageMain>
      <GlobalChat />
    </>
  );
}
