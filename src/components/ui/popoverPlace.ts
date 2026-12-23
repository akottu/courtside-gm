/**
 * Where a small floating list goes beside the thing it explains (NetAdjustment's breakdown), kept inside the
 * screen: it hangs just below the anchor, ending at the anchor's right edge; with no room on the left it slides
 * right, with none on the right it slides left, and with no room below it flips above.
 */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const POPOVER_MARGIN = 8; // px kept clear of the screen's edges
export const POPOVER_GAP = 4; // px between the anchor and the list

export function popoverPlace(
  anchor: Box,
  size: { width: number; height: number },
  screen: { width: number; height: number },
): { left: number; top: number } {
  const m = POPOVER_MARGIN;
  const left = Math.max(m, Math.min(anchor.right - size.width, screen.width - size.width - m));
  const below = anchor.bottom + POPOVER_GAP;
  const top = below + size.height > screen.height - m ? Math.max(m, anchor.top - size.height - POPOVER_GAP) : below;
  return { left, top };
}
