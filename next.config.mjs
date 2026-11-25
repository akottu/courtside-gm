/** @type {import('next').NextConfig} */
const nextConfig = {
  // X-Factor is a setting, not a mode: its CPU games moved to /cpu-game.
  async redirects() {
    return [{ source: "/xfactor", destination: "/cpu-game", permanent: true }];
  },
};

export default nextConfig;
