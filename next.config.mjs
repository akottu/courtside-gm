/** @type {import('next').NextConfig} */
const nextConfig = {
  // The browser journeys build the app into their own folder, so a build for them
  // doesn't touch the dev server's .next (scripts/test/journeys.ts).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    // The link-preview cards read their fonts from disk at run time (src/server/share/cardFonts.ts,
    // jerseyLettering.ts): the site card, share links, and match, group and challenge previews.
    outputFileTracingIncludes: Object.fromEntries(
      ["/og/home", "/share/og", "/match/**", "/group/**", "/challenge/**"].map((route) => [
        route,
        ["./src/server/share/fonts/*.woff", "./src/server/share/jersey/*.woff"],
      ]),
    ),
  },
  async redirects() {
    return [
      // X-Factor is its own mode at /x-factor. It used to be a setting played on
      // /cpu-game, and /xfactor permanently redirected there, which browsers
      // remember; sending both here (and not reusing /xfactor) avoids a loop.
      { source: "/xfactor", destination: "/x-factor", permanent: false },
      { source: "/cpu-game", destination: "/x-factor", permanent: false },
      // Starting Five Grid and Connections were retired on Dec 6 2026: old links land on Solo.
      { source: "/grid", destination: "/play/new?vs=solo", permanent: false },
      { source: "/connections", destination: "/play/new?vs=solo", permanent: false },
      // Give and Take replaced Open Book on Dec 20 2026.
      { source: "/open-book", destination: "/give-and-take", permanent: false },
      // Locker Room replaced Mulligan on Dec 20 2026.
      { source: "/mulligan", destination: "/locker-room", permanent: false },
      // How to play became Rules, and Privacy joined Terms on one page, on Jan 1 2027.
      { source: "/how-to-play", destination: "/rules", permanent: false },
      { source: "/privacy", destination: "/terms#privacy", permanent: false },
      // /survival was the solo Gauntlet's name for an hour on Nov 25 2026, with a
      // permanent /gauntlet → /survival redirect that browsers may remember, so
      // /survival shows the Gauntlet page in place (see rewrites; a redirect back would loop).
    ];
  },
  async headers() {
    return [
      // The icon sprite's name carries its content hash (scripts/data/build-icon-sprite.ts),
      // so browsers and the CDN can keep it for good.
      { source: "/icons/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // Same for the pool data (scripts/data/build-pool-data.ts).
      { source: "/data/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
  async rewrites() {
    return [{ source: "/survival", destination: "/gauntlet" }];
  },
};

export default nextConfig;
