import SiteHeader from "@/components/site/SiteHeader";

/**
 * What a game page shows before its script has run (the Suspense fallback):
 * the header and the outline of a draft, so the screen isn't blank.
 */
export default function PageSkeleton() {
  return (
    <>
      <SiteHeader />
      <main aria-busy="true" className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 pb-10 pt-6">
        <span className="sr-only">Loading…</span>
        <div className="h-7 w-48 animate-pulse rounded-lg bg-neutral-900" />
        <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <div className="h-72 animate-pulse rounded-[18px] border border-neutral-900 bg-[#101010]" />
          <div className="h-72 animate-pulse rounded-[18px] border border-neutral-900 bg-[#101010]" />
        </div>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl border border-neutral-900 bg-[#101010]" />
          ))}
        </div>
      </main>
    </>
  );
}
