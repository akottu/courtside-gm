import type { Config } from "tailwindcss";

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
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
      },
    },
  },
  plugins: [],
};
export default config;
