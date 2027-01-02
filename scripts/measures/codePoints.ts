// What coverage counts in a source file, read from its TypeScript: every function, every arm of a branch and every
// line that starts a statement. The same points are counted whether or not a test ran the file, so a file no test
// reaches counts in full (none covered), and the numbers don't depend on how V8 happened to report a run.
import ts from "typescript";

/** A place in the source: 1-based line, 0-based column (the source map's convention). */
export interface Pos {
  line: number;
  column: number;
}

export interface CodePoints {
  /** Each function with a body, at the start of its body. */
  functions: Pos[];
  /** Each way a branch can go, at the start of that arm: both arms of `?:`, an `if`'s then and else, the right side
   *  of `&&` / `||` / `??`, each `case` with statements, a `catch`, a loop's body. */
  branches: Pos[];
  /** Each line a statement starts on (imports, types and declarations that don't run aren't statements here). */
  lines: Pos[];
}

const LOGICAL = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
  ts.SyntaxKind.AmpersandAmpersandEqualsToken,
  ts.SyntaxKind.BarBarEqualsToken,
  ts.SyntaxKind.QuestionQuestionEqualsToken,
]);

/** Statements that run: not imports, type declarations, `declare`, or function declarations (hoisted, counted as functions). */
function runs(node: ts.Node): boolean {
  if (ts.isImportDeclaration(node) || ts.isImportEqualsDeclaration(node) || ts.isExportDeclaration(node)) return false;
  if (ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isModuleDeclaration(node)) return false;
  if (ts.isFunctionDeclaration(node) || ts.isEmptyStatement(node) || ts.isBlock(node)) return false;
  if (ts.isVariableStatement(node) && node.modifiers?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword))
    return false;
  return (
    ts.isStatement(node) || ts.isClassDeclaration(node) || ts.isEnumDeclaration(node) || ts.isExportAssignment(node)
  );
}

/** The functions, branch arms and statement lines of a file. */
export function codePoints(path: string, text: string): CodePoints {
  const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  const at = (node: ts.Node): Pos => {
    const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
    return { line: line + 1, column: character };
  };
  const points: CodePoints = { functions: [], branches: [], lines: [] };
  const lines = new Map<number, Pos>();
  const line = (node: ts.Node) => {
    const pos = at(node);
    if (!lines.has(pos.line)) lines.set(pos.line, pos);
  };
  const visit = (node: ts.Node) => {
    if (ts.isFunctionLike(node) && (node as ts.FunctionLikeDeclaration).body) {
      const body = (node as ts.FunctionLikeDeclaration).body!;
      points.functions.push(at(body));
      // An arrow's expression body is the function's one statement.
      if (!ts.isBlock(body)) line(body);
    } else if (ts.isIfStatement(node)) {
      points.branches.push(at(node.thenStatement));
      if (node.elseStatement) points.branches.push(at(node.elseStatement));
    } else if (ts.isConditionalExpression(node)) {
      points.branches.push(at(node.whenTrue), at(node.whenFalse));
    } else if (ts.isBinaryExpression(node) && LOGICAL.has(node.operatorToken.kind)) {
      points.branches.push(at(node.right));
    } else if ((ts.isCaseClause(node) || ts.isDefaultClause(node)) && node.statements.length > 0) {
      points.branches.push(at(node.statements[0]));
    } else if (ts.isCatchClause(node)) {
      points.branches.push(at(node.block));
    } else if (ts.isIterationStatement(node, false)) {
      points.branches.push(at(node.statement));
    }
    if (runs(node)) line(node);
    ts.forEachChild(node, visit);
  };
  visit(source);
  points.lines = Array.from(lines.values()).sort((a, b) => a.line - b.line);
  return points;
}
