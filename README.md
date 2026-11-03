This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Supabase setup (optional)

The game against the CPU runs entirely client-side and works with no Supabase
project at all — sign-in and saved history simply don't appear. To turn those on:

1. **Credentials.** Copy `.env.local.example` to `.env.local` and fill in
   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from
   Project Settings → API.
2. **Schema.** Run `supabase/schema.sql` in the SQL Editor. It creates the
   `profiles` and `games` tables, their RLS policies, the signup trigger that
   backfills a profile row, and the public `get_leaderboard()` function. It is
   safe to re-run.
3. **Google OAuth.** Enable the Google provider under Authentication →
   Providers, and set Authentication → URL Configuration → Site URL to the
   origin you're running on (e.g. `http://localhost:3000`). Sign-in redirects
   back to the site root, so no per-path redirect entries are needed.

Stats on `/profile` and the landing-page leaderboard are derived from the
`games` table — there's no aggregates table to keep in sync.

## AI series recaps (optional)

Set `ANTHROPIC_API_KEY` in `.env.local` and the results screen asks Claude for
the series recap, marking it with a small "AI Recap" badge. The key is
server-side only — the call happens in the `/api/recap` route, never in the
browser.

With no key, or on any failure (rate limit, timeout, exhausted budget, a
declined request), the screen silently keeps the recap generated locally by
`lib/narrative.ts`. Failures are logged server-side so a misconfigured key is
diagnosable rather than invisible. Whichever recap is displayed is the one
saved to `games.recap_text`, with `games.recap_source` recording which kind it
was.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
