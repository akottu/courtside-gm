import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";

/** A colour from the kit's tokens (src/components/kit/theme.css), as RGB channels so an opacity can be added. */
function token(name: string): string {
  return `rgb(var(--color-${name}) / <alpha-value>)`;
}

/** A font-<style> family: its font (a --font-<name> variable from src/app/fonts/siteFonts.ts), then fallbacks. */
function font(name: string, ...fallbacks: string[]): string[] {
  return [`var(--font-${name})`, ...fallbacks];
}

/**
 * The neutral tokens (kit/theme.css): text (ink), borders (line) and panel fills, each step's dark value the neutral
 * step it replaced. They sit where `neutral` sits in Tailwind's palette, and each group runs from light to dark as the
 * neutral steps did, so the stylesheet orders their classes as it ordered the classes they replaced.
 */
const NEUTRAL_TOKENS = {
  ink: {
    DEFAULT: token("ink"),
    bright: token("ink-bright"),
    soft: token("ink-soft"),
    body: token("ink-body"),
    muted: token("ink-muted"),
    faint: token("ink-faint"),
    dim: token("ink-dim"),
    off: token("ink-off"),
  },
  line: {
    loud: token("line-loud"),
    bold: token("line-bold"),
    strong: token("line-strong"),
    DEFAULT: token("line"),
    faint: token("line-faint"),
  },
  panel: {
    strong: token("panel-strong"),
    raised: token("panel-raised"),
    DEFAULT: token("panel"),
    deep: token("panel-deep"),
  },
};

/**
 * Status colours as tokens (kit/theme.css), by use, each beside its hue in the palette and in that hue's step order:
 * `danger` (red: losses, errors, leaving) and `success` (emerald: wins, gains, done). Text `text-danger` (400;
 * `-soft` 300), fills `bg-danger-fill` (500; `-fill-bright` 400, `-wash` 950, `-wash-strong` 900), borders
 * `border-danger-line` (500; `-line-bright` 400, `-line-deep` 900); the same for success.
 */
const DANGER_TOKENS = {
  danger: {
    soft: token("danger-soft"),
    DEFAULT: token("danger"),
    "fill-bright": token("danger-fill-bright"),
    fill: token("danger-fill"),
    "wash-strong": token("danger-wash-strong"),
    wash: token("danger-wash"),
    "line-bright": token("danger-line-bright"),
    line: token("danger-line"),
    "line-deep": token("danger-line-deep"),
  },
};

const SUCCESS_TOKENS = {
  success: {
    soft: token("success-soft"),
    DEFAULT: token("success"),
    "fill-bright": token("success-fill-bright"),
    fill: token("success-fill"),
    wash: token("success-wash"),
    "line-bright": token("success-line-bright"),
    line: token("success-line"),
    "line-deep": token("success-line-deep"),
  },
};

const config: Config = {
  content: [
    // Everything under src/: hooks and contexts render class names too.
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    // Tailwind's palette in its own order, with the neutral tokens beside `neutral`.
    colors: {
      inherit: colors.inherit,
      current: colors.current,
      transparent: colors.transparent,
      black: colors.black,
      white: colors.white,
      slate: colors.slate,
      gray: colors.gray,
      zinc: colors.zinc,
      neutral: colors.neutral,
      ...NEUTRAL_TOKENS,
      stone: colors.stone,
      red: colors.red,
      ...DANGER_TOKENS,
      orange: colors.orange,
      amber: colors.amber,
      yellow: colors.yellow,
      lime: colors.lime,
      green: colors.green,
      emerald: colors.emerald,
      ...SUCCESS_TOKENS,
      teal: colors.teal,
      cyan: colors.cyan,
      sky: colors.sky,
      blue: colors.blue,
      indigo: colors.indigo,
      violet: colors.violet,
      purple: colors.purple,
      fuchsia: colors.fuchsia,
      pink: colors.pink,
      rose: colors.rose,
    },
    extend: {
      // The site's type: one style per kind of text, each a font-<style> class (fonts in src/app/fonts/siteFonts.ts).
      // Use these, never a font by name (tests/config/fontStyles.test.ts). Body text needs no class.
      fontFamily: {
        /** Body text: paragraphs, descriptions, anything without a style of its own. */
        sans: font("titillium-web", "Arial", "sans-serif"),
        /** Page titles (one per page) and the series result headline. Capitals only. */
        title: font("bungee", "Impact", "sans-serif"),
        /** Card, section and challenge titles. Capitals only. */
        cardtitle: font("bungee-inline", "Impact", "sans-serif"),
        /** Small all-caps labels over a section or a value: TODAY'S PUZZLE, RUN OVER, SERIES. */
        label: font("russo-one", "Arial", "sans-serif"),
        /** A GM's nickname, the title they earned ("SWEEP SURGEON"). */
        nickname: font("metal-mania", "Georgia", "serif"),
        /** Column headers in tables and box scores. */
        tablehead: font("oxanium", "ui-monospace", "monospace"),
        /** Small print: meta lines, hints, footnotes, timestamps. */
        small: font("titillium-small", "Arial", "sans-serif"),
        /** A player's name, as written ("LeBron James"). */
        player: font("teko", "Arial Narrow", "sans-serif"),
        /** A GM's name (it wears their name decor). */
        username: font("russo-one", "Arial", "sans-serif"),
        /** Game modes and player pools. Capitals only. */
        mode: font("bungee-inline", "Impact", "sans-serif"),
        /** Team names: Your Squad, CPU Squad. */
        team: font("russo-one", "Arial", "sans-serif"),
        /** Buttons and button-like links. */
        button: font("titillium-web", "Arial", "sans-serif"),
        /** Tabs, toggles and small pills. */
        tab: font("titillium-web", "Arial", "sans-serif"),
        /** Money in a draft: budgets, bids, prices paid, and the bid keypad (coins are font-coins). */
        money: font("oxanium", "ui-monospace", "monospace"),
        /** Badges, chips and tags: YOU, NEW, positions, traits. */
        badge: font("titillium-small", "Arial", "sans-serif"),
        /** Hero numbers: a big streak, score or GM rating. */
        bignum: font("oxanium", "ui-monospace", "monospace"),
        /** A player's rating (a list's rating, a court card's, the 92 on a trading card). */
        rating: font("aladin", "Georgia", "serif"),
        /** A team's power and a lineup's rating (Power 83.4). */
        power: font("oxanium", "ui-monospace", "monospace"),
        /** Coins: a balance, a price in the Shop, a reward (+100). */
        coins: font("oxanium", "ui-monospace", "monospace"),
        /** The big rating on the draft card: the rating font, sized so its metal shows beside the jersey. */
        bigrating: font("aladin", "Georgia", "serif"),
        /** The player's name on the draft card you bid on (everywhere else it's font-player). */
        bigname: font("teko", "Arial Narrow", "sans-serif"),
        /** Every other number: ranks, scores, stats, timers, counts, a GM's rating. */
        num: font("oxanium", "ui-monospace", "monospace"),
        /** A recap's headline. */
        recaphead: font("bangers", "Impact", "sans-serif"),
        /** A recap's story. */
        recapstory: font("titillium-web", "Arial", "sans-serif"),
        /** The wordmark (components/ui/Wordmark). */
        logo: font("bungee", "Impact", "sans-serif"),
      },
      // Small print below text-xs (12px). Font size only; half a pixel up from the text-[11px] values they replaced.
      fontSize: {
        "2xs": "11.5px",
        "3xs": "10.5px",
        "4xs": "9.5px",
      },
      colors: {
        /** The page. Colours that follow light and dark are the kit's tokens (src/components/kit/theme.css). */
        background: token("background"),
        /** The wordmark's GM and the favicon (amber, like brand-500). */
        gold: "#f59e0b",
        foreground: token("foreground"),
        /** The site's accent: calls to action, highlights, selection. Change the brand here. */
        brand: {
          ...colors.amber,
          /** The play card and other warm panels. */
          tint: token("brand-tint"),
          /** A chosen option (chips, toggles). */
          selected: token("brand-selected"),
        },
        /**
         * The accent as tokens (kit/theme.css), by use: text (`text-accent`, brand-400 in dark; `-pale`, `-soft`,
         * `-strong` for 200, 300, 500), fills (`bg-accent-fill`, brand-500; `-fill-bright` 400) and borders and rings
         * (`border-accent-line`, brand-500; `-line-bright` 400, `-line-deep` 700). Right after `brand`, each use running
         * in the brand steps' order, so class order is what it was.
         */
        accent: {
          pale: token("accent-pale"),
          soft: token("accent-soft"),
          DEFAULT: token("accent"),
          strong: token("accent-strong"),
          "fill-bright": token("accent-fill-bright"),
          fill: token("accent-fill"),
          "line-bright": token("accent-line-bright"),
          line: token("accent-line"),
          "line-deep": token("accent-line-deep"),
        },
        /** Cards and panels on the page. */
        surface: {
          DEFAULT: token("surface"),
          /** Inputs and wells, a step darker than a card. */
          sunken: token("surface-sunken"),
        },
        /** A mode's name by its kind (kit/ModeName): 1v1 amber, Solo rose, Group lime, Puzzle violet. */
        kind: {
          "1v1": token("kind-1v1"),
          solo: token("kind-solo"),
          group: token("kind-group"),
          puzzle: token("kind-puzzle"),
        },
      },
      zIndex: {
        sticky: "10", // bars that stick within a page
        header: "20", // the site header
        popover: "30", // menus and search results
        float: "40", // fixed corner notes
        overlay: "50", // chat panels, sheets
        toast: "60", // achievement toasts, above everything but <dialog> (the top layer)
      },
    },
  },
  plugins: [],
};
export default config;
