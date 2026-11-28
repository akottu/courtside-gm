import type { Metadata } from "next";
import LegalPage, { LegalSection } from "@/components/site/LegalPage";
import { CONTACT_EMAIL, SITE_NAME } from "@/app/_shared/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `What ${SITE_NAME} collects when you play, how it's used, who it's shared with, and how to delete your account.`,
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Privacy"
      title="Privacy Policy"
      intro={
        <p>
          {SITE_NAME} is a free NBA draft game. You can play without an account. If you sign in, we keep what we need to
          run your games, ratings and coins, and nothing is ever sold. This page says exactly what that is.
        </p>
      }
    >
      <LegalSection title="What we collect">
        <ul>
          <li>
            <strong>Your Google sign-in:</strong> your name, email address and profile picture, from Google when you
            sign in. We never see your Google password.
          </li>
          <li>
            <strong>Your play:</strong> the games you play (rosters, bids, results), your ratings, coins, unlocked
            pools, streaks, missions, Franchise team, friends, and messages you send in game chats.
          </li>
          <li>
            <strong>Usage:</strong> pages visited and basic device information, through Vercel Analytics and Google
            Analytics, to see what&apos;s working. Google Analytics uses cookies.
          </li>
          <li>
            <strong>Your browser&apos;s storage:</strong> settings like sound, your last CPU level and drafts in
            progress, kept on your device.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="What other players can see">
        <p>
          Your display name, picture, username, profile (games, ratings, titles, collection) and leaderboard places are
          public, and so are messages you post in chat. Your email address is never shown to anyone.
        </p>
      </LegalSection>

      <LegalSection title="How it's used">
        <ul>
          <li>
            To run the game: save your games, keep ratings and standings, pay out coins, match you with opponents.
          </li>
          <li>
            To email you the daily theme and reminders, only if you leave email updates on. Every email has a one-tap
            unsubscribe, and you can turn them off on your profile.
          </li>
          <li>To fix bugs and decide what to build next.</li>
        </ul>
        <p>No ads, and we don&apos;t sell or rent your information to anyone.</p>
      </LegalSection>

      <LegalSection title="Services we use">
        <p>These companies process data for us, only to provide their part of the game:</p>
        <ul>
          <li>Supabase: accounts and the game database.</li>
          <li>Vercel: hosting and analytics.</li>
          <li>Google: sign-in and Google Analytics.</li>
          <li>Resend: sending emails.</li>
          <li>
            Anthropic: writing the AI recap of a finished series. It receives the game (players, bids, scores), not your
            email.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="AI GMs">
        <p>
          Some of the GMs you&apos;ll meet in online games, leaderboards and Franchise of the Month are AI GMs that we
          run, so there&apos;s always someone to play. They play by the same rules as everyone else.
        </p>
      </LegalSection>

      <LegalSection title="Keeping and deleting your data">
        <p>
          We keep your account until you delete it. You can delete it any time from your <a href="/profile">profile</a>{" "}
          (Delete account): your profile, games, ratings, coins, Franchise team, friends and messages are removed right
          away. Group games you were in keep your seat as &ldquo;Deleted GM&rdquo; so other players&apos; results still
          add up.
        </p>
        <p>
          To get a copy of your data, or for anything else about your privacy, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </LegalSection>

      <LegalSection title="Children">
        <p>
          {SITE_NAME} isn&apos;t meant for children under 13, and we don&apos;t knowingly collect information from them.
          If you think a child has signed up, email us and we&apos;ll delete the account.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>If this policy changes, we&apos;ll update the date at the top, and mention big changes in the Dev Notes.</p>
      </LegalSection>
    </LegalPage>
  );
}
