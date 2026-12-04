import Link from "next/link";
import Icon from "./Icon";
import type { IconName } from "./iconPaths";

/**
 * The redesign's shared look (Nov 2026): dark cards with soft corners, small
 * tracked-out section labels, one amber call to action per screen, teal for
 * anything online or live. Pages build from these so they stay consistent.
 */

/** A plain card. */
export const card = "rounded-[18px] border border-neutral-800 bg-surface";
/** The amber card for the main thing to play. */
export const playCard = "rounded-[22px] border border-brand-700 bg-brand-tint";
/** The teal card for online and live things. */
export const onlineCard = "rounded-[22px] border border-[#1e3a3a] bg-[#0b1414]";

/** Buttons. Every one is at least 44px tall. */
export const btnPrimary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-brand-500 px-5 text-[15px] font-extrabold text-neutral-950 transition hover:bg-brand-400 active:scale-[0.98] disabled:opacity-50";
export const btnOutline =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-neutral-700 px-4 text-sm font-semibold text-neutral-200 transition hover:border-neutral-500 hover:text-white disabled:opacity-50";
/** The weekly challenge's button (sky, like weekly missions). */
export const btnWeekly =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-sky-400 px-5 text-[15px] font-extrabold text-sky-950 transition hover:bg-sky-300 active:scale-[0.98] disabled:opacity-50";
/** The daily draft's button (emerald, like daily missions). */
export const btnDaily =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-emerald-400 px-5 text-[15px] font-extrabold text-emerald-950 transition hover:bg-emerald-300 active:scale-[0.98] disabled:opacity-50";
export const btnTeal =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] bg-teal-400 px-5 text-[15px] font-extrabold text-teal-950 transition hover:bg-teal-300 active:scale-[0.98] disabled:opacity-50";

/** The small, tracked-out label over a section. */
export function SectionLabel({
  children,
  className = "",
  as: As = "h2",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  as?: "h2" | "h3" | "p";
  id?: string;
}) {
  return (
    <As id={id} className={`text-xs font-bold uppercase tracking-[0.16em] text-neutral-400 ${className}`}>
      {children}
    </As>
  );
}

/**
 * The top of a page: the title, a line under it, and anything on the right.
 * No way back by default: the header's Courtside GM title is always the way
 * home. `back` adds a link only to somewhere else (New Game, Online…).
 */
export function PageHeader({
  title,
  subtitle,
  back = null,
  right,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  back?: { href: string; label: string } | null;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      {back && (
        <Link
          href={back.href}
          className="inline-flex min-h-8 items-center gap-1.5 self-start text-sm font-semibold text-neutral-400 hover:text-white"
        >
          <Icon name="arrow_back" /> {back.label}
        </Link>
      )}
      {(title || right) && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            {title && <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-[34px]">{title}</h1>}
            {subtitle && <p className="mt-1.5 text-[15px] text-neutral-400">{subtitle}</p>}
          </div>
          {right}
        </div>
      )}
    </div>
  );
}

/** The page body: the redesign's width and gutters. */
export function PageMain({
  children,
  className = "",
  wide = false,
}: {
  children: React.ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <main
      className={`mx-auto flex w-full ${wide ? "max-w-[1180px]" : "max-w-[1120px]"} flex-col gap-6 px-4 pb-16 pt-5 sm:px-6 ${className}`}
    >
      {children}
    </main>
  );
}

/** A green dot and a line, for live counts. */
export function LiveDot({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-semibold text-emerald-300 ${className}`}>
      <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden />
      {children}
    </span>
  );
}

/** An icon in a mode's colour. */
export function ModeIcon({ icon, color, className = "" }: { icon: IconName; color: string; className?: string }) {
  return <Icon name={icon} className={className} style={{ color }} />;
}
