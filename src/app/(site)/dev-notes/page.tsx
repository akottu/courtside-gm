import Title from "@/components/kit/Title";
import Eyebrow from "@/components/kit/Eyebrow";
import type { Metadata } from "next";
import MarkDevNotesSeen from "@/components/site/MarkDevNotesSeen";
import { DEV_NOTES, type NoteItem } from "@/content/devNotes";

export const metadata: Metadata = {
  title: "Dev Notes — What's New in Courtside GM",
  description: "Weekly updates to Courtside GM: new modes, pools, features, balance changes and fixes.",
  alternates: { canonical: "/dev-notes" },
};

const SECTIONS = [
  { key: "added", label: "New", dot: "bg-emerald-400", text: "text-emerald-400" },
  { key: "changed", label: "Changes", dot: "bg-brand-400", text: "text-brand-400" },
  { key: "fixed", label: "Fixes", dot: "bg-sky-400", text: "text-sky-400" },
] as const;

function Items({ items }: { items: NoteItem[] }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {items.map(([title, detail]) => (
        <li key={title} className="text-sm leading-relaxed text-neutral-400">
          <span className="font-semibold text-neutral-100">{title}.</span> {detail}
        </li>
      ))}
    </ul>
  );
}

export default function DevNotesPage() {
  return (
    <>
      <MarkDevNotesSeen />
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-4 py-10">
        <header className="text-center">
          <Eyebrow size="xs" className="text-brand-400">
            Dev Notes
          </Eyebrow>
          <Title className="mt-1 text-white" style={{ textWrap: "balance" }}>
            What&apos;s new in Courtside GM
          </Title>
          <p className="mt-2 text-sm text-neutral-500">Every week&apos;s updates, in one place.</p>
        </header>

        {DEV_NOTES.map((note, i) => (
          <article key={note.id} className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="font-num text-xs font-semibold text-neutral-500">{note.range}</p>
              {i === 0 && (
                <Eyebrow
                  as="span"
                  size="xs"
                  className="rounded-full border border-brand-500/40 bg-brand-500/10 px-2.5 py-0.5 text-brand-400"
                >
                  Latest
                </Eyebrow>
              )}
            </div>
            <h2 className="mt-2 text-lg font-bold leading-snug text-white" style={{ textWrap: "balance" }}>
              {note.headline}
            </h2>

            <div className="mt-5 flex flex-col gap-6">
              {SECTIONS.map(({ key, label, dot, text }) =>
                note[key].length ? (
                  <section key={key}>
                    <h3
                      className={`mb-2.5 flex items-center gap-2 text-2xs font-bold uppercase tracking-widest ${text}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
                      {label}
                    </h3>
                    <Items items={note[key]} />
                  </section>
                ) : null,
              )}
            </div>
          </article>
        ))}
      </main>
    </>
  );
}
