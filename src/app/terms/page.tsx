import type { Metadata } from "next";
import LegalPage, { LegalSection } from "@/components/site/LegalPage";
import { CONTACT_EMAIL, SITE_NAME } from "@/app/_shared/site";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: `The rules for playing ${SITE_NAME}: accounts, fair play, coins, chat and the AI GMs.`,
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Terms"
      title="Terms of Use"
      intro={
        <p>
          {SITE_NAME} is a free game made for fun. By playing, you agree to these terms. They&apos;re short, and written
          to be read.
        </p>
      }
    >
      <LegalSection title="Your account">
        <p>
          You sign in with Google and you&apos;re responsible for what happens on your account. One account per person.
          You can delete your account any time from your profile.
        </p>
      </LegalSection>

      <LegalSection title="Play fair">
        <ul>
          <li>No cheating, scripts or bots of your own, and no exploiting bugs to win games, coins or ratings.</li>
          <li>No harassment, hate, spam or anything illegal in names or chat.</li>
          <li>Don&apos;t try to break, overload or get into parts of the site that aren&apos;t yours.</li>
        </ul>
        <p>We can reset ratings or coins, remove names or messages, or close accounts that break these rules.</p>
      </LegalSection>

      <LegalSection title="Coins, pools and ratings">
        <p>
          Coins are earned by playing and can only be spent in the game. They have no cash value, can&apos;t be bought,
          sold or traded, and we may change how they&apos;re earned or what things cost. Ratings and leaderboards can be
          adjusted when the game is rebalanced or a bug is fixed.
        </p>
      </LegalSection>

      <LegalSection title="AI GMs">
        <p>
          Some GMs in online games, leaderboards and Franchise of the Month are AI GMs we run, so there&apos;s always a
          game to play. They play by the same rules as everyone else.
        </p>
      </LegalSection>

      <LegalSection title="Players and teams">
        <p>
          {SITE_NAME} is a fan-made game and isn&apos;t affiliated with, endorsed by or sponsored by the NBA, its teams
          or its players. Player names and statistics are used to describe the players; ratings are our own.
        </p>
      </LegalSection>

      <LegalSection title="No guarantees">
        <p>
          The game is provided as it is. We work to keep it running and your progress safe, but we can&apos;t promise
          it&apos;ll always be available or bug-free, and we may change or end features. To the extent the law allows,
          we&apos;re not liable for losses from using the game.
        </p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>
          If these terms change, we&apos;ll update the date at the top. Questions: email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
