import Title from "@/components/kit/Title";
import Link from "next/link";
import Icon from "./Icon";
import type { IconName } from "./iconPaths";

/**
 * The redesign's shared look (Nov 2026): dark cards with soft corners, small
 * tracked-out section labels, one amber call to action per screen, teal for
 * anything online or live. Pages build from these so they stay consistent.
 */

/** A plain card. */
export const card = "rounded-[18px] border border-line bg-surface";
/** The amber card for the main thing to play. */
export const playCard = "rounded-[22px] border border-accent-line-deep bg-brand-tint";

/** Buttons. Every one is at least 44px tall. */
export const btnPrimary =
  "inline-flex font-button min-h-12 items-center justify-center gap-2 rounded-[14px] bg-accent-fill px-5 text-[15px] font-extrabold text-neutral-950 transition hover:bg-accent-fill-bright active:scale-[0.98] disabled:opacity-50";
export const btnOutline =
  "inline-flex font-button min-h-11 items-center justify-center gap-2 rounded-xl border border-line-strong px-4 text-sm font-semibold text-ink-soft transition hover:border-line-loud hover:text-ink disabled:opacity-50";
export const btnTeal =
  "inline-flex font-button min-h-12 items-center justify-center gap-2 rounded-[14px] bg-teal-400 px-5 text-[15px] font-extrabold text-teal-950 transition hover:bg-teal-300 active:scale-[0.98] disabled:opacity-50";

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
    <As id={id} className={`font-label text-xs font-bold uppercase tracking-[0.16em] text-ink-muted ${className}`}>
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
          className="inline-flex min-h-8 items-center gap-1.5 self-start text-sm font-semibold text-ink-muted hover:text-ink"
        >
          <Icon name="arrow_back" /> {back.label}
        </Link>
      )}
      {(title || right) && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            {title && <Title className="text-ink">{title}</Title>}
            {subtitle && <p className="mt-1.5 text-[15px] text-ink-muted">{subtitle}</p>}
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
    <span className={`inline-flex items-center gap-2 text-sm font-semibold text-success-soft ${className}`}>
      <span className="h-2 w-2 rounded-full bg-success-fill-bright" aria-hidden />
      {children}
    </span>
  );
}

/** An icon in a mode's colour. */
export function ModeIcon({ icon, color, className = "" }: { icon: IconName; color: string; className?: string }) {
  return <Icon name={icon} className={className} style={{ color }} />;
}
