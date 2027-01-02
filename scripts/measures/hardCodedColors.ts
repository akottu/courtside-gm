// Colours written into UI code instead of taken from the kit's theme tokens (react-standards §12, "Light and dark"):
// a hex value (`#121212`), a colour function (`rgba(…)`), or a Tailwind palette class (`text-neutral-400`,
// `bg-white/5`, `border-brand-500`). Each one is a colour that can't follow the theme, so light mode needs it moved
// onto a token. The count may only go down.
import ts from "typescript";

/** Share images and their cards stay as they are in both themes (the owner's call), so they aren't counted. */
const SHARE_IMAGE = /(^|\/)(opengraph-image|twitter-image|shareCard)\.tsx?$|^src\/app\/og\//;

/** Where the count runs: the UI (components outside the kit, pages), without the API or share images. */
export const inColorScope = (path: string): boolean =>
  /^src\/(components|app)\//.test(path) &&
  !path.startsWith("src/components/kit/") &&
  !path.startsWith("src/app/api/") &&
  !SHARE_IMAGE.test(path) &&
  /\.tsx?$/.test(path);

const PALETTE = [
  "white",
  "black",
  "slate",
  "gray",
  "zinc",
  "neutral",
  "stone",
  "red",
  "orange",
  "amber",
  "yellow",
  "lime",
  "green",
  "emerald",
  "teal",
  "cyan",
  "sky",
  "blue",
  "indigo",
  "violet",
  "purple",
  "fuchsia",
  "pink",
  "rose",
  // The theme's own scales, not yet tokens: the brand (amber) and the wordmark's gold.
  "brand",
  "gold",
].join("|");

const UTILITIES =
  "text|bg|border(?:-[trblxyse])?|ring|ring-offset|from|via|to|fill|stroke|outline|divide|shadow|decoration|accent|caret|placeholder";

/** One colour each: a palette class (with a variant prefix or an opacity), a hex value, or a colour function. */
export const COLOR_PATTERN = new RegExp(
  [
    `(?<![\\w-])(?:${UTILITIES})-(?:${PALETTE})(?:-(?:50|[1-9]00|950|tint|selected))?(?:\\/\\d+)?(?![\\w-])`,
    "#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z])",
    "\\b(?:rgba?|hsla?)\\(",
  ].join("|"),
  "g",
);

/** How many colours a file's strings hold (every string and template part; comments don't count). */
export function hardCodedColors(path: string, text: string): number {
  const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  let n = 0;
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
    )
      n += (node.text.match(COLOR_PATTERN) ?? []).length;
    ts.forEachChild(node, visit);
  };
  visit(source);
  return n;
}
