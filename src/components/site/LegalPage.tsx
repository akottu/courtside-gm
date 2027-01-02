import Title from "@/components/kit/Title";
import Link from "next/link";
import Eyebrow from "@/components/kit/Eyebrow";
import { LEGAL_UPDATED, RULES_HREF, TERMS_HREF } from "@/content/site";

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
  /** The label over the title; left out where it would repeat the title. */
  eyebrow?: string;
  title: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 pb-16 pt-8">
      <header>
        {eyebrow && <Eyebrow className="text-brand-400">{eyebrow}</Eyebrow>}
        <Title className="mt-1 text-white" style={{ textWrap: "balance" }}>
          {title}
        </Title>
        {dated && <p className="mt-1 text-xs text-neutral-500">Last updated {LEGAL_UPDATED}</p>}
        <div className="mt-4 text-[15px] leading-relaxed text-neutral-300">{intro}</div>
      </header>
      <div className="legal flex flex-col gap-7">{children}</div>
      <nav className="flex flex-wrap gap-4 border-t border-neutral-800 pt-5 text-sm font-semibold text-neutral-400">
        <Link href="/" className="hover:text-brand-400">
          Home
        </Link>
        <Link href={RULES_HREF} className="hover:text-brand-400">
          Rules
        </Link>
        <Link href={TERMS_HREF} className="hover:text-brand-400">
          Privacy &amp; Terms
        </Link>
      </nav>
    </main>
  );
}

/** One titled section of a reading page: an h2, or an h3 inside a LegalPart. */
export function LegalSection({
  title,
  level = 2,
  children,
}: {
  title: string;
  level?: 2 | 3;
  children: React.ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section className="flex flex-col gap-2.5 text-[15px] leading-relaxed text-neutral-300 [&_a]:font-semibold [&_a]:text-brand-400 [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-white">
      <Heading className="text-lg font-extrabold text-white">{title}</Heading>
      {children}
    </section>
  );
}

/** A part of a reading page that holds several documents (Terms, then Privacy): its own heading and anchor. */
export function LegalPart({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-7">
      <h2 className="border-b border-neutral-800 pb-2 text-2xl font-title text-white">{title}</h2>
      {children}
    </section>
  );
}
