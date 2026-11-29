import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";

const config: Config = {
  content: [
    // Everything under src/: hooks and contexts render class names too.
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        recap: ["var(--font-recap)", "Arial Narrow", "system-ui", "sans-serif"],
      },
      // Small print below text-xs (12px). Font size only, like the text-[11px] values they replace.
      fontSize: {
        "2xs": "11px",
        "3xs": "10px",
        "4xs": "9px",
      },
      colors: {
        /** The page (also --background in globals.css). */
        background: "#0a0a0a",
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
