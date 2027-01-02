import Eyebrow from "@/components/kit/Eyebrow";
import { card } from "@/components/ui";
import type { KitPart } from "./kitParts";

/** The kit page's body: a card a part, its role, then each variant with what it is. */
export default function KitShowcase({ parts }: { parts: KitPart[] }) {
  return (
    <div className="flex flex-col gap-4">
      {parts.map((part) => (
        <section key={part.name} aria-labelledby={`kit-${part.name}`} className={`${card} p-5`}>
          <Eyebrow as="h2" id={`kit-${part.name}`} className="text-brand-400">
            {part.name}
          </Eyebrow>
          <p className="mt-1 text-neutral-400">{part.role}</p>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {part.examples.map((ex) => (
              <li key={ex.label} className="flex flex-col gap-2 rounded-xl border border-neutral-800 p-3">
                <span className="text-neutral-500">{ex.label}</span>
                <div className="flex min-h-10 items-center">{ex.node}</div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
