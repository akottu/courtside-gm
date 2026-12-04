import type { Metadata } from "next";
import { pageMeta } from "@/app/_shared/seo";
import GmName from "@/components/play/GmName";
import OnlineSetup, { LobbyCard } from "@/components/play/OnlineSetup";
import OpenGames from "@/components/play/OpenGames";
import RatingLeaderboard from "@/components/progression/RatingLeaderboard";
import MyRatingsCard from "@/components/progression/MyRatingsCard";
import YourGames from "@/components/play/YourGames";
import PendingChallenges from "@/components/play/PendingChallenges";
import { PageHeader, PageMain, SectionLabel } from "@/components/ui";

export const metadata: Metadata = pageMeta({
  path: "/play/online",
  title: "Play Online — Rated 1v1 NBA Draft",
  description:
    "Rated 1v1 blind-bid NBA drafts against other GMs, a day a move. Every mode keeps its own rating, plus 8-GM group drafts that start when they fill.",
});

/** Online: rated games against real GMs, 1v1 or in a group lobby. */
export default function OnlinePage() {
  return (
    <PageMain>
      <PageHeader
        title="Online"
        subtitle="Rated games against real GMs and friends. Every mode keeps its own rating."
      />
      <PendingChallenges />
      <YourGames scope="all" hideWhenEmpty />
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-col gap-6 lg:flex-[2]">
          <OnlineSetup />
          <OpenGames />
          <section aria-labelledby="groups-h" className="flex flex-col gap-2.5">
            <SectionLabel id="groups-h">Group games · start the moment they fill</SectionLabel>
            <LobbyCard mode="gauntlet" />
            <LobbyCard mode="sealed-list" />
            <LobbyCard mode="read-the-room" />
            <LobbyCard mode="tag-team" />
          </section>
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
          <MyRatingsCard />
          <RatingLeaderboard />
        </div>
      </div>
      <GmName prompt="Other players see you as" />
    </PageMain>
  );
}
