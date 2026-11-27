import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { LEGAL_UPDATED } from "@/lib/site";

/** A plain reading page for the privacy policy, terms and the like. */
export default function LegalPage({
  eyebrow,
  title,
  intro,
  children,
  dated = true,
}: {
  /** Show "Last updated" (the legal pages). */
  dated?: boolean;
  eyebrow: string;
  title: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 pb-16 pt-8">
        <header>
          <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">{eyebrow}</p>
          <h1 className="mt-1 text-3xl font-extrabold text-white" style={{ textWrap: "balance" }}>
            {title}
          </h1>
          {dated && <p className="mt-1 text-xs text-neutral-500">Last updated {LEGAL_UPDATED}</p>}
          <div className="mt-4 text-[15px] leading-relaxed text-neutral-300">{intro}</div>
        </header>
        <div className="legal flex flex-col gap-7">{children}</div>
        <nav className="flex flex-wrap gap-4 border-t border-neutral-800 pt-5 text-sm font-semibold text-neutral-400">
          <Link href="/" className="hover:text-amber-400">
            Home
          </Link>
          <Link href="/how-to-play" className="hover:text-amber-400">
            How to play
          </Link>
          <Link href="/privacy" className="hover:text-amber-400">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-amber-400">
            Terms
          </Link>
        </nav>
      </main>
    </>
  );
}

/** One titled section of a legal page. */
export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 text-[15px] leading-relaxed text-neutral-300 [&_a]:font-semibold [&_a]:text-amber-400 [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-white">
      <h2 className="text-lg font-extrabold text-white">{title}</h2>
      {children}
    </section>
  );
}
