/**
 * The puzzles: no draft, a few minutes, a new one every day, made to share.
 * The one list behind the home page's Today's puzzles and anything else that
 * shows them together.
 */
export interface PuzzleInfo {
  id: string;
  name: string;
  href: string;
  /** An icon name (src/components/ui/iconPaths). */
  icon: string;
  /** One line on what today's one is. */
  tagline: string;
}

export const PUZZLES: PuzzleInfo[] = [
  {
    id: "perfect-team",
    name: "Perfect Team",
    href: "/perfect-team",
    icon: "extension",
    tagline: "Best five for $25 · rated",
  },
  {
    id: "higher-lower",
    name: "Higher or Lower",
    href: "/higher-lower",
    icon: "height",
    tagline: "How long can your streak go?",
  },
  {
    id: "starting-grid",
    name: "Starting Five Grid",
    href: "/grid",
    icon: "grid_view",
    tagline: "Nine squares, nine guesses",
  },
  {
    id: "connections",
    name: "Connections",
    href: "/connections",
    icon: "workspaces",
    tagline: "Four groups of four",
  },
];
