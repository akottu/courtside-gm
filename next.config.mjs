/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      // X-Factor is its own mode at /x-factor. It used to be a setting played on
      // /cpu-game, and /xfactor permanently redirected there, which browsers
      // remember; sending both here (and not reusing /xfactor) avoids a loop.
      { source: "/xfactor", destination: "/x-factor", permanent: false },
      { source: "/cpu-game", destination: "/x-factor", permanent: false },
      // The single-player streak mode is Survival now; Gauntlet is the group mode.
      { source: "/gauntlet", destination: "/survival", permanent: true },
    ];
  },
};

export default nextConfig;
