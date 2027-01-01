import type { Metadata } from "next";
import LegalPage, { LegalPart, LegalSection } from "@/components/site/LegalPage";
import { CONTACT_EMAIL, SITE_NAME } from "@/content/site";

export const metadata: Metadata = {
  title: "Privacy & Terms",
  description: `The rules for playing ${SITE_NAME}, and what it collects when you play, how it's used, who it's shared with and how to delete your account.`,
  alternates: { canonical: "/terms" },
};

const mail = <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

/** The terms of use and the privacy policy, one page in two parts (/privacy redirects to #privacy). */
export default function PrivacyAndTermsPage() {
  return (
    <LegalPage
      eyebrow="Privacy & Terms"
      title="Privacy & Terms"
      intro={
        <p>
          {SITE_NAME} is a free game made for fun. By playing, you agree to the terms below. You can play without an
          account; if you sign in, we keep what we need to run your games, ratings and coins, and nothing is ever sold.
          Both parts are short, and written to be read.
        </p>
      }
    >
      <LegalPart id="terms" title="Terms of use">
        <LegalSection level={3} title="Your account">
          <p>
            You sign in with Google and you&apos;re responsible for what happens on your account. One account per
            person. You can delete your account any time from your profile.
          </p>
        </LegalSection>

        <LegalSection level={3} title="Play fair">
          <ul>
            <li>No cheating, scripts or bots of your own, and no exploiting bugs to win games, coins or ratings.</li>
            <li>No harassment, hate, spam or anything illegal in names or chat.</li>
            <li>Don&apos;t try to break, overload or get into parts of the site that aren&apos;t yours.</li>
          </ul>
          <p>We can reset ratings or coins, remove names or messages, or close accounts that break these rules.</p>
        </LegalSection>

        <LegalSection level={3} title="Coins, pools and ratings">
          <p>
            Coins are earned by playing and can only be spent in the game. They have no cash value, can&apos;t be
            bought, sold or traded, and we may change how they&apos;re earned or what things cost. Ratings and
            leaderboards can be adjusted when the game is rebalanced or a bug is fixed.
          </p>
        </LegalSection>

        <LegalSection level={3} title="AI GMs">
          <p>
            Some GMs in online games, leaderboards and the Monthly Franchise are AI GMs we run, so there&apos;s always a
            game to play. They play by the same rules as everyone else.
          </p>
        </LegalSection>

        <LegalSection level={3} title="Players and teams">
          <p>
            {SITE_NAME} is a fan-made game and isn&apos;t affiliated with, endorsed by or sponsored by the NBA, its
            teams or its players. Player names and statistics are used to describe the players; ratings are our own.
          </p>
        </LegalSection>

        <LegalSection level={3} title="No guarantees">
          <p>
            The game is provided as it is. We work to keep it running and your progress safe, but we can&apos;t promise
            it&apos;ll always be available or bug-free, and we may change or end features. To the extent the law
            allows, we&apos;re not liable for losses from using the game.
          </p>
        </LegalSection>
      </LegalPart>

      <LegalPart id="privacy" title="Privacy policy">
        <LegalSection level={3} title="What we collect">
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
              <strong>Playing as a guest:</strong> joining a group game without an account keeps the name you type with
              that game.
            </li>
            <li>
              <strong>Usage:</strong> pages visited and basic device information, through Vercel Analytics and Google
              Analytics (which uses cookies), and our own count of visits, drafts started and finished, and shares,
              tied only to a random id kept in your browser, never to your name or email.
            </li>
            <li>
              <strong>Your browser&apos;s storage:</strong> settings like sound, your last CPU level and drafts in
              progress, kept on your device.
            </li>
          </ul>
        </LegalSection>

        <LegalSection level={3} title="What other players can see">
          <p>
            Your display name, picture, username, nickname, profile (games, ratings, collection) and leaderboard places
            are public, and so are messages you post in chat. Your email address is never shown to anyone.
          </p>
        </LegalSection>

        <LegalSection level={3} title="How it's used">
          <ul>
            <li>
              To run the game: save your games, keep ratings and standings, pay out coins, match you with opponents.
            </li>
            <li>
              To email you the daily theme, streak reminders and a note when you drop on a leaderboard, only if you
              leave email updates on. Every email has a one-tap unsubscribe, and you can turn them off on your profile.
            </li>
            <li>To fix bugs and decide what to build next.</li>
          </ul>
          <p>No ads, and we don&apos;t sell or rent your information to anyone.</p>
        </LegalSection>

        <LegalSection level={3} title="Services we use">
          <p>These companies process data for us, only to provide their part of the game:</p>
          <ul>
            <li>Supabase: accounts and the game database.</li>
            <li>Vercel: hosting and analytics.</li>
            <li>Google: sign-in and Google Analytics.</li>
            <li>GitHub: runs our scheduled jobs (the AI GMs and the weekly features), which read game data.</li>
            <li>Resend: sending emails.</li>
            <li>
              Anthropic: writing the AI recap of a finished series and the nickname on your profile. It receives your
              games and stats, not your email.
            </li>
            <li>YouTube: the trailer on the home page, in its privacy-enhanced mode.</li>
          </ul>
        </LegalSection>

        <LegalSection level={3} title="Keeping and deleting your data">
          <p>
            We keep your account until you delete it. You can delete it any time from your{" "}
            <a href="/profile">profile</a> (Delete account): your profile, games, ratings, coins, Franchise team,
            friends and messages are removed right away. Group games you were in keep your seat as &ldquo;Deleted
            GM&rdquo; so other players&apos; results still add up.
          </p>
          <p>To get a copy of your data, or for anything else about your privacy, email {mail}.</p>
        </LegalSection>

        <LegalSection level={3} title="Children">
          <p>
            {SITE_NAME} isn&apos;t meant for children under 13, and we don&apos;t knowingly collect information from
            them. If you think a child has signed up, email us and we&apos;ll delete the account.
          </p>
        </LegalSection>
      </LegalPart>

      <LegalSection title="Changes and contact">
        <p>
          If these terms or this policy change, we&apos;ll update the date at the top, and mention big changes in the
          Dev Notes. Questions: email {mail}.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
