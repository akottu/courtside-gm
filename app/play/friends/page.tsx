"use client";

import ChallengeByName from "@/components/play/ChallengeByName";
import CreateMatch from "@/components/play/CreateMatch";
import GmName from "@/components/play/GmName";
import JoinByCode from "@/components/play/JoinByCode";
import PageHeading from "@/components/play/PageHeading";
// import Rankings from "@/components/play/Rankings";
import YourGames from "@/components/play/YourGames";
import SiteHeader from "@/components/SiteHeader";

export default function FriendsPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center gap-7 px-5 py-10">
        <PageHeading title="vs Friends" subtitle="Set it up, send the link. Only people with the link or code can join." />
        <YourGames scope="friends" hideWhenEmpty />
        <ChallengeByName />
        <CreateMatch audience="friends" />
        <JoinByCode />
        <GmName />
        {/* <Rankings /> — hidden until more online play */}
      </main>
    </>
  );
}
