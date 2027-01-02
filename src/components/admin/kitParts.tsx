import type { ReactNode } from "react";
import Eyebrow from "@/components/kit/Eyebrow";
import IconAction from "@/components/kit/IconAction";
import ModeName from "@/components/kit/ModeName";
import Title from "@/components/kit/Title";
import BrandIcon from "@/components/ui/BrandIcon";
import Icon from "@/components/ui/Icon";

/** One way a kit part can look, as the kit page shows it. */
export interface KitExample {
  label: string;
  node: ReactNode;
}

/** A kit part on the kit page: its file, the role it plays, and every variant it has. */
export interface KitPart {
  name: string;
  role: string;
  examples: KitExample[];
}

/**
 * Every part in src/components/kit, in every variant, for the kit page (/admin/kit). A new part, or a new variant,
 * goes here too (tests/config/kitPage.test.ts checks every part is listed).
 */
export const KIT_PARTS: KitPart[] = [
  {
    name: "Eyebrow",
    role: "The small capitals label over a card or section",
    examples: [
      { label: "as a paragraph (default)", node: <Eyebrow>Daily draft</Eyebrow> },
      { label: "large, over a page section", node: <Eyebrow size="lg">Leaderboard</Eyebrow> },
      { label: "small, in a dense card", node: <Eyebrow size="sm">This week</Eyebrow> },
      { label: "extra small, in a table or chip", node: <Eyebrow size="xs">Rank</Eyebrow> },
      { label: "as a heading (h2)", node: <Eyebrow as="h2">Today&apos;s puzzles</Eyebrow> },
      { label: "in the brand colour", node: <Eyebrow className="text-brand-400">Your move</Eyebrow> },
      {
        label: "sharing its line",
        node: (
          <Eyebrow className="flex w-full justify-between text-neutral-400">
            <span>Weekly challenge</span>
            <span>2d 4h</span>
          </Eyebrow>
        ),
      },
    ],
  },
  {
    name: "Title",
    role: "A page's or a screen's title, in the title font",
    examples: [
      { label: "a page's title (default, h1)", node: <Title className="text-white">NBA player pools</Title> },
      {
        label: "a run's header",
        node: (
          <Title size="hero" className="text-white">
            How far can you go?
          </Title>
        ),
      },
      {
        label: "a message screen",
        node: (
          <Title size="message" className="text-white">
            Match not found
          </Title>
        ),
      },
      {
        label: "as a section heading (h2)",
        node: (
          <Title as="h2" size="message" className="text-white">
            Terms of use
          </Title>
        ),
      },
      { label: "in a mode's colour", node: <Title className="text-lime-200">The Cut</Title> },
    ],
  },
  {
    name: "ModeName",
    role: "A mode's or a pool's name in the mode font",
    examples: [
      { label: "in a line (default: the line's size)", node: <ModeName className="text-white">Throwback</ModeName> },
      {
        label: "a home card's heading (xl, white)",
        node: (
          <ModeName as="h2" size="xl" className="text-white">
            Standard
          </ModeName>
        ),
      },
      {
        label: "a big mode tile (lg), 1v1",
        node: (
          <ModeName size="lg" kind="1v1">
            Standard
          </ModeName>
        ),
      },
      {
        label: "an opponent choice (md)",
        node: (
          <ModeName size="md" className="text-white">
            vs CPU
          </ModeName>
        ),
      },
      {
        label: "a kind's heading (sm)",
        node: (
          <ModeName size="sm" className="text-white">
            Heads up
          </ModeName>
        ),
      },
      {
        label: "a small mode tile (xs), Solo",
        node: (
          <ModeName size="xs" kind="Solo">
            Gauntlet
          </ModeName>
        ),
      },
      {
        label: "Group",
        node: (
          <ModeName size="xs" kind="Group">
            Playoff Run
          </ModeName>
        ),
      },
      {
        label: "Puzzle",
        node: (
          <ModeName size="xs" kind="Puzzle">
            Perfect Team
          </ModeName>
        ),
      },
    ],
  },
  {
    name: "IconAction",
    role: "An action that is only an icon, with a 36px tap area",
    examples: [
      {
        label: "a button",
        node: (
          <IconAction label="Sound on" onClick={() => undefined}>
            <Icon name="volume_up" />
          </IconAction>
        ),
      },
      {
        label: "a link to a page of the site",
        node: (
          <IconAction label="Dev Notes" href="/dev-notes">
            <Icon name="edit_note" />
          </IconAction>
        ),
      },
      {
        label: "a link to another site (new tab)",
        node: (
          <IconAction label="YouTube" href="https://www.youtube.com" external>
            <BrandIcon name="youtube" />
          </IconAction>
        ),
      },
    ],
  },
];
