import Link from "next/link";
import SiteHeader from "@/components/site/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">Out of bounds</p>
        <h1 className="text-2xl font-extrabold text-white">That page doesn&apos;t exist</h1>
        <p className="text-sm text-neutral-400">The link may be old, or the game it pointed to has ended.</p>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-xl bg-amber-500 px-5 text-sm font-extrabold text-neutral-950 hover:bg-amber-400"
        >
          Back to the game
        </Link>
      </main>
    </>
  );
}
