import Link from "next/link";
import ActivityFeed from "@/components/ActivityFeed";
import DailyStreak from "@/components/DailyStreak";
import DailyThemeCard from "@/components/DailyThemeCard";
// import DailyTournament from "@/components/DailyTournament"; // TODO: wire up entry flow before enabling
import SiteHeader from "@/components/SiteHeader";
import WeeklyChallenge from "@/components/WeeklyChallenge";
import WeeklyMissions from "@/components/WeeklyMissions";
import YourGames from "@/components/play/YourGames";

const DOORS = [
  { href: "/play/cpu", title: "vs CPU", body: "Draft against the computer. Multiple player pools, no sign-in needed." },
  { href: "/play/friends", title: "vs Friends", body: "1v1 or a group of up to 8. Send a link; play async or live." },
  { href: "/play/online", title: "Online", body: "Jump into an open game with other GMs, or start one." },
];

export default function LandingPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-9 px-6 py-12 text-center">
        <div>
          <h1 className="bg-gradient-to-b from-amber-300 to-amber-600 bg-clip-text text-5xl font-extrabold tracking-tight text-transparent sm:text-6xl">
            Courtside GM
          </h1>
          <p className="mt-3 text-lg text-neutral-400">Draft your squad. Outsmart the market.</p>
        </div>

        <YourGames scope="all" hideWhenEmpty />

        <DailyStreak />

        <WeeklyMissions />

        {/* <DailyTournament /> — TODO: wire up draft→tournament entry flow */}

        <WeeklyChallenge />

        <DailyThemeCard />

        <section className="grid w-full gap-3">
          {DOORS.map((d) => (
            <Link
              key={d.href}
              href={d.href}
              className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-neutral-800 bg-neutral-900/60 px-5 py-4 text-left transition hover:border-amber-500 hover:bg-neutral-900"
            >
              <span>
                <span className="block text-xl font-extrabold text-white group-hover:text-amber-400">{d.title}</span>
                <span className="block text-sm text-neutral-500">{d.body}</span>
              </span>
              <span className="text-2xl text-neutral-600 transition group-hover:translate-x-0.5 group-hover:text-amber-400">&rsaquo;</span>
            </Link>
          ))}
        </section>

        <ActivityFeed />

        <p className="text-xs text-neutral-600">
          $25 budget &middot; 5 roster slots &middot; blind bids &middot; 7-game series
        </p>

        <a
          href="https://discord.gg/wt3gtgUxMe"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 rounded-full border border-neutral-800 px-4 py-2 text-xs font-semibold text-neutral-400 transition hover:border-indigo-500 hover:text-indigo-400"
        >
          <svg width="18" height="14" viewBox="0 0 71 55" fill="currentColor" aria-hidden="true">
            <path d="M60.1 4.9A58.5 58.5 0 0 0 45.4.2a.2.2 0 0 0-.2.1 40.8 40.8 0 0 0-1.8 3.7 54 54 0 0 0-16.2 0A37.4 37.4 0 0 0 25.4.3a.2.2 0 0 0-.2-.1A58.4 58.4 0 0 0 10.5 4.9a.2.2 0 0 0-.1.1C1.5 18.7-.9 32.2.3 45.5v.2a58.9 58.9 0 0 0 17.7 9a.2.2 0 0 0 .3-.1 42.1 42.1 0 0 0 3.6-5.9.2.2 0 0 0-.1-.3 38.8 38.8 0 0 1-5.5-2.6.2.2 0 0 1 0-.4l1.1-.9a.2.2 0 0 1 .2 0 42 42 0 0 0 35.8 0 .2.2 0 0 1 .2 0l1.1.9a.2.2 0 0 1 0 .3 36.4 36.4 0 0 1-5.5 2.7.2.2 0 0 0-.1.3 47.2 47.2 0 0 0 3.6 5.9.2.2 0 0 0 .3.1A58.7 58.7 0 0 0 70.4 45.7v-.2c1.4-15-2.3-28.4-9.9-40.1a.2.2 0 0 0-.1-.1ZM23.7 37.3c-3.5 0-6.3-3.2-6.3-7.1s2.8-7.1 6.3-7.1 6.4 3.2 6.3 7.1c0 3.9-2.8 7.1-6.3 7.1Zm23.2 0c-3.5 0-6.3-3.2-6.3-7.1s2.8-7.1 6.3-7.1 6.4 3.2 6.3 7.1c0 3.9-2.7 7.1-6.3 7.1Z"/>
          </svg>
          Join the Discord
        </a>
      </main>
    </>
  );
}
