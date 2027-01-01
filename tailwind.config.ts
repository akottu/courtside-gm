import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";

/** A font-<style> family: its font (a --font-<name> variable from src/app/fonts/siteFonts.ts), then fallbacks. */
function font(name: string, ...fallbacks: string[]): string[] {
  return [`var(--font-${name})`, ...fallbacks];
}

const config: Config = {
  content: [
    // Everything under src/: hooks and contexts render class names too.
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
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
        small: font("barlow-condensed", "Arial Narrow", "sans-serif"),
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
        badge: font("barlow-condensed", "Arial Narrow", "sans-serif"),
        /** Hero numbers: a big streak, score or GM rating. */
        bignum: font("oxanium", "ui-monospace", "monospace"),
        /** A player's rating (a list's rating, a court card's, the 92 on a trading card). */
        rating: font("spicy-rice", "Arial Black", "sans-serif"),
        /** A team's power and a lineup's rating (Power 83.4). */
        power: font("oxanium", "ui-monospace", "monospace"),
        /** Coins: a balance, a price in the Shop, a reward (+100). */
        coins: font("oxanium", "ui-monospace", "monospace"),
        /** The big rating on the draft card: the rating font, sized so its metal shows beside the jersey. */
        bigrating: font("spicy-rice", "Arial Black", "sans-serif"),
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
        /** The page (also --background in globals.css). */
        background: "#0a0a0a",
        /** The wordmark's GM and the favicon (amber, like brand-500). */
        gold: "#f59e0b",
        foreground: "var(--foreground)",
        /** The site's accent: calls to action, highlights, selection. Change the brand here. */
        brand: {
          ...colors.amber,
          /** The play card and other warm panels. */
          tint: "#1a1305",
          /** A chosen option (chips, toggles). */
          selected: "#1f1708",
        },
        /** Cards and panels on the page. */
        surface: {
          DEFAULT: "#121212",
          /** Inputs and wells, a step darker than a card. */
          sunken: "#0d0d0d",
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
