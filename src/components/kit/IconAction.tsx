import Link from "next/link";
import type { ReactNode } from "react";

/** The bare icon action's look: the icon alone, no circle, with a tap area of at least 36px. */
const LOOK =
  "relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-lg text-neutral-400 transition hover:text-brand-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500";

/**
 * An action that is only an icon (the footer's Instagram, YouTube, sound and Dev Notes): the one place that look is
 * set. A link when given `href` (`external` opens another site in a new tab), else a button. `label` is its name for
 * screen readers and its hover tip.
 */
export default function IconAction({
  label,
  href,
  external = false,
  onClick,
  children,
}: {
  label: string;
  href?: string;
  external?: boolean;
  onClick?: () => void;
  /** The icon, plus anything pinned to it (an unread dot). */
  children: ReactNode;
}) {
  if (href && external)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" title={label} aria-label={label} className={LOOK}>
        {children}
      </a>
    );
  if (href)
    return (
      <Link href={href} title={label} aria-label={label} className={LOOK}>
        {children}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} className={LOOK}>
      {children}
    </button>
  );
}
