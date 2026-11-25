/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      // X-Factor is its own mode at /x-factor. It used to be a setting played on
      // /cpu-game, and /xfactor permanently redirected there, which browsers
      // remember; sending both here (and not reusing /xfactor) avoids a loop.
      { source: "/xfactor", destination: "/x-factor", permanent: false },
      { source: "/cpu-game", destination: "/x-factor", permanent: false },
      // /survival was the solo Gauntlet's name for an hour on Nov 25 2026, with a
      // permanent /gauntlet → /survival redirect that browsers may remember, so
      // /survival shows the Gauntlet page in place (see rewrites; a redirect back would loop).
    ];
  },
  async rewrites() {
    return [{ source: "/survival", destination: "/gauntlet" }];
  },
};

export default nextConfig;
