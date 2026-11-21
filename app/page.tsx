import ActivityFeed from "@/components/ActivityFeed";
import DailyThemeCard from "@/components/DailyThemeCard";
import DevNotesLink from "@/components/DevNotesLink";
import GlobalChat from "@/components/GlobalChat";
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

        <WeeklyChallenge />

        <DailyThemeCard />

        <OpenGamesAlert />

        <StreakAndMissions />

        <ActivityFeed />

        <p className="text-xs text-neutral-600">
          $25 budget &middot; 5 roster slots &middot; blind bids &middot; 7-game series
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <MuteButton />
          <DevNotesLink />
        </div>
      </main>
      <GlobalChat />
    </>
  );
}
