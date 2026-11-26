"use client";

import GmName from "@/components/play/GmName";
import OnlineSetup, { LobbyCard } from "@/components/play/OnlineSetup";
import OpenGames from "@/components/play/OpenGames";
import RatingLeaderboard from "@/components/RatingLeaderboard";
import ModeRatings, { useRatings } from "@/components/ModeRatings";
import YourGames from "@/components/play/YourGames";
import SiteHeader from "@/components/SiteHeader";
import { card, LiveDot, PageHeader, PageMain, SectionLabel } from "@/components/ui";
import { useAuth } from "@/lib/AuthContext";
import { useOnlineCount } from "@/lib/sitePresence";

/** Online: rated games against real GMs, 1v1 or in a group lobby. */
export default function OnlinePage() {
  const { user } = useAuth();
  const online = useOnlineCount();
  const ratings = useRatings(user?.id ?? null);
  return (
    <>
      <SiteHeader />
      <PageMain>
        <PageHeader
          title="Online"
          subtitle="Rated games against real GMs. Every mode keeps its own rating."
          right={
            online !== null && online > 0 ? (
              <LiveDot>
                {online} GM{online === 1 ? "" : "s"} online now
              </LiveDot>
            ) : undefined
          }
        />
        <YourGames scope="online" hideWhenEmpty />
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-col gap-6 lg:flex-[2]">
            <OnlineSetup />
            <OpenGames />
            <section aria-labelledby="groups-h" className="flex flex-col gap-2.5">
              <SectionLabel id="groups-h">Group games · start the moment they fill</SectionLabel>
              <div className="grid gap-3 md:grid-cols-2">
                <LobbyCard mode="gauntlet" />
                <LobbyCard mode="playoff-run" />
              </div>
            </section>
          </div>
          <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
            {user && (
              <aside aria-labelledby="mine-h" className={`${card} p-4 sm:p-[18px]`}>
                <SectionLabel id="mine-h">Your ratings</SectionLabel>
                <div className="mt-2">
                  {ratings ? (
                    <ModeRatings ratings={ratings} variant="list" />
                  ) : (
                    <div className="h-20 animate-pulse rounded-lg bg-neutral-900" />
                  )}
                </div>
              </aside>
            )}
            <RatingLeaderboard />
          </div>
        </div>
        <GmName prompt="Other players see you as" />
      </PageMain>
    </>
  );
}
