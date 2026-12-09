"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import Icon, { type IconName } from "@/components/ui/Icon";
import { useRecapBusy } from "@/hooks/recapLock";
import { defaultOpponentFor, MODE_CATALOG, newGameHref } from "@/domain/modes/catalog";

/** One of a puzzle's own buttons: a click or a link. */
export interface PuzzleAction {
  label: ReactNode;
  icon?: IconName;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
}

const base =
  "flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold leading-tight transition active:scale-[0.98] disabled:opacity-50 sm:text-[15px]";
const STYLES = {
  primary: `${base} bg-violet-400 font-extrabold text-violet-950 hover:bg-violet-300`,
  secondary: `${base} border border-violet-400/50 text-violet-200 hover:border-violet-300 hover:bg-violet-400/10`,
  quiet: `${base} border border-neutral-800 text-neutral-300 hover:border-neutral-600 hover:text-white`,
};

function ActionButton({
  action,
  look,
  className = "",
}: {
  action: PuzzleAction;
  look: keyof typeof STYLES;
  className?: string;
}) {
  const inner = (
    <>
      {action.icon && <Icon name={action.icon} />} {action.label}
    </>
  );
  const cls = `${STYLES[look]} ${className}`;
  return action.href ? (
    <Link href={action.href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={action.onClick} disabled={action.disabled} className={cls}>
      {inner}
    </button>
  );
}

/**
 * Every puzzle's buttons after a result, one layout for all of them: the
 * puzzle's own two side by side (the main one filled in the puzzle purple),
 * any third under them, then New game and Home, quieter, in the same grid.
 */
export default function PuzzleActions({
  mode,
  primary,
  secondary,
  extra,
}: {
  /** The puzzle's catalog id: New game opens on its usual opponent (Solo). */
  mode: string;
  primary: PuzzleAction;
  secondary?: PuzzleAction;
  extra?: PuzzleAction;
}) {
  // Held while the try is saved and its coins and rating come in (src/hooks/recapLock).
  const busy = useRecapBusy();
  const router = useRouter();
  const opponent = defaultOpponentFor(MODE_CATALOG.find((m) => m.id === mode));
  return (
    <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-2.5" data-testid="puzzle-actions">
      <ActionButton action={primary} look="primary" className={secondary ? "" : "col-span-2"} />
      {secondary && <ActionButton action={secondary} look="secondary" />}
      {extra && <ActionButton action={extra} look="secondary" className="col-span-2" />}
      <ActionButton
        action={{
          label: "New game",
          icon: "add",
          onClick: () => router.push(newGameHref(opponent, mode)),
          disabled: busy,
        }}
        look="quiet"
      />
      <ActionButton
        action={{ label: "Home", icon: "home", onClick: () => router.push("/"), disabled: busy }}
        look="quiet"
      />
    </div>
  );
}
