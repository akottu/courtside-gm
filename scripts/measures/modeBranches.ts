// Branches on which mode a game is, outside that mode's own files (architecture-standards §8): a comparison like
// `mode === "blacktop"` or a `case "blacktop":` in a switch on a mode. Each one is a difference between modes that
// belongs on the mode's interface instead. The count may only go down.
import ts from "typescript";

/** A name that holds a mode: `mode`, `gameMode`, `game.mode`, `modeId`, `lobbyMode`. */
const MODE_NAME = /(^|[a-z])(mode|Mode)(Id)?$/;

function namesAMode(node: ts.Expression): boolean {
  const inner = ts.isParenthesizedExpression(node) ? node.expression : node;
  if (ts.isIdentifier(inner)) return MODE_NAME.test(inner.text);
  if (ts.isPropertyAccessExpression(inner))
    // `game.mode`, or a mode's id (`mode.id`, `gameMode(x).id`).
    return MODE_NAME.test(inner.name.text) || (inner.name.text === "id" && namesAMode(inner.expression));
  if (ts.isCallExpression(inner) && ts.isIdentifier(inner.expression)) return MODE_NAME.test(inner.expression.text);
  if (ts.isElementAccessExpression(inner) && ts.isStringLiteral(inner.argumentExpression))
    return MODE_NAME.test(inner.argumentExpression.text);
  return false;
}

const literalOf = (node: ts.Expression): string | null =>
  ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ? node.text : null;

const EQUALITY = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
]);

/** Whether `path` is one of mode `id`'s own files: its name or a folder on its path is the mode (`full-gm/`, `fullGm.ts`). */
export function isModesOwnFile(path: string, id: string): boolean {
  const flat = (s: string) => s.toLowerCase().replace(/[-_]/g, "");
  const want = flat(id);
  return path
    .split("/")
    .map((part) => flat(part.replace(/\.[^.]+$/, "")))
    .some((part) => part === want || part.startsWith(want));
}

export interface ModeBranch {
  path: string;
  line: number;
  mode: string;
}

/** Every branch on a mode in one file that isn't that mode's own file. */
export function modeBranchesIn(path: string, text: string): ModeBranch[] {
  const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  const found: ModeBranch[] = [];
  const note = (node: ts.Node, mode: string) => {
    if (!isModesOwnFile(path, mode))
      found.push({ path, line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1, mode });
  };
  const visit = (node: ts.Node) => {
    if (ts.isBinaryExpression(node) && EQUALITY.has(node.operatorToken.kind)) {
      const [l, r] = [literalOf(node.left), literalOf(node.right)];
      if (l !== null && namesAMode(node.right)) note(node, l);
      else if (r !== null && namesAMode(node.left)) note(node, r);
    } else if (ts.isSwitchStatement(node) && namesAMode(node.expression)) {
      for (const clause of node.caseBlock.clauses) {
        const value = ts.isCaseClause(clause) ? literalOf(clause.expression) : null;
        if (value !== null) note(clause, value);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}
