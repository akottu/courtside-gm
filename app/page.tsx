import Link from "next/link";
import DailyThemeCard from "@/components/DailyThemeCard";
import NotificationPrefs from "@/components/NotificationPrefs";
import SiteHeader from "@/components/SiteHeader";
import WeeklyChallenge from "@/components/WeeklyChallenge";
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

        <NotificationPrefs />

        <p className="text-xs text-neutral-600">
          $25 budget &middot; 5 roster slots &middot; blind bids &middot; 7-game series
        </p>
      </main>
    </>
  );
}
