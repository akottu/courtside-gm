"use client";

import CreateMatch from "@/components/play/CreateMatch";
import GmName from "@/components/play/GmName";
import OpenGames from "@/components/play/OpenGames";
import PageHeading from "@/components/play/PageHeading";
// import Rankings from "@/components/play/Rankings";
import YourGames from "@/components/play/YourGames";
import SiteHeader from "@/components/SiteHeader";

export default function OnlinePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-7 px-5 py-10">
        <PageHeading title="Online" subtitle="Play GMs you don't know yet: jump into an open game or start one." />
        <GmName prompt="Other players see you as" />
        <YourGames scope="online" hideWhenEmpty />
        <CreateMatch audience="online" />
        <OpenGames />
        {/* <Rankings showAvatars={false} /> — hidden until more online play */}
      </main>
    </>
  );
}
