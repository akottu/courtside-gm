import ActivityFeed from "@/components/ActivityFeed";
import DailyThemeCard from "@/components/DailyThemeCard";
import WeeklyTournament from "@/components/DailyTournament";
import RatingLeaderboard from "@/components/RatingLeaderboard";
import MuteButton from "@/components/MuteButton";
import OnboardingOverlay from "@/components/OnboardingOverlay";
import OpenGamesAlert from "@/components/OpenGamesAlert";
import PlayButtons from "@/components/PlayButtons";
import PlayersToday from "@/components/PlayersToday";
import SiteHeader from "@/components/SiteHeader";
import StreakAndMissions from "@/components/StreakAndMissions";
import WeeklyChallenge from "@/components/WeeklyChallenge";

export default function LandingPage() {
  return (
    <>
      <OnboardingOverlay />
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-9 px-6 py-12 text-center">
        <div>
          <h1 className="bg-gradient-to-b from-amber-300 to-amber-600 bg-clip-text text-5xl font-extrabold tracking-tight text-transparent sm:text-6xl">
            Courtside GM
          </h1>
          <p className="mt-3 text-lg text-neutral-400">Draft your squad. Outsmart the market.</p>
        </div>

        <PlayersToday />

        {/* Play buttons with notification badges for your-turn games */}
        <PlayButtons />

        <WeeklyTournament />

        <WeeklyChallenge />

        <DailyThemeCard />

        <OpenGamesAlert />

        <StreakAndMissions />

        <ActivityFeed />
        <RatingLeaderboard />

        <p className="text-xs text-neutral-600">
          $25 budget &middot; 5 roster slots &middot; blind bids &middot; 7-game series
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <MuteButton />
          <a
            href="https://discord.gg/wt3gtgUxMe"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-full border border-neutral-800 px-4 py-2 text-xs font-semibold text-neutral-400 transition hover:border-indigo-500 hover:text-indigo-400"
          >
            <svg width="18" height="14" viewBox="0 0 71 55" fill="currentColor" aria-hidden="true">
              <path d="M60.1 4.9A58.5 58.5 0 0 0 45.4.2a.2.2 0 0 0-.2.1 40.8 40.8 0 0 0-1.8 3.7 54 54 0 0 0-16.2 0A37.4 37.4 0 0 0 25.4.3a.2.2 0 0 0-.2-.1A58.4 58.4 0 0 0 10.5 4.9a.2.2 0 0 0-.1.1C1.5 18.7-.9 32.2.3 45.5v.2a58.9 58.9 0 0 0 17.7 9a.2.2 0 0 0 .3-.1 42.1 42.1 0 0 0 3.6-5.9.2.2 0 0 0-.1-.3 38.8 38.8 0 0 1-5.5-2.6.2.2 0 0 1 0-.4l1.1-.9a.2.2 0 0 1 .2 0 42 42 0 0 0 35.8 0 .2.2 0 0 1 .2 0l1.1.9a.2.2 0 0 1 0 .3 36.4 36.4 0 0 1-5.5 2.7.2.2 0 0 0-.1.3 47.2 47.2 0 0 0 3.6 5.9.2.2 0 0 0 .3.1A58.7 58.7 0 0 0 70.4 45.7v-.2c1.4-15-2.3-28.4-9.9-40.1a.2.2 0 0 0-.1-.1ZM23.7 37.3c-3.5 0-6.3-3.2-6.3-7.1s2.8-7.1 6.3-7.1 6.4 3.2 6.3 7.1c0 3.9-2.8 7.1-6.3 7.1Zm23.2 0c-3.5 0-6.3-3.2-6.3-7.1s2.8-7.1 6.3-7.1 6.4 3.2 6.3 7.1c0 3.9-2.7 7.1-6.3 7.1Z"/>
            </svg>
            Discord
          </a>
          <a
            href="https://www.instagram.com/courtsidegmgame"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-full border border-neutral-800 px-4 py-2 text-xs font-semibold text-neutral-400 transition hover:border-pink-500 hover:text-pink-400"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
            </svg>
            Instagram
          </a>
        </div>
      </main>
    </>
  );
}
