// The changes mutation testing makes to a file (scripts/measures/mutation.ts), read from its TypeScript: each is a
// small edit a test should notice (a flipped comparison, a branch forced one way, a function emptied). The set
// follows Stryker's main mutators; strings, arrays and numbers are left alone (mostly labels and tuning numbers).
import ts from "typescript";
import type { Pos } from "./codePoints";

export interface Mutant {
  /** Stable within a file: `<start>:<end>:<replacement>`. */
  id: string;
  file: string;
  /** Where it is, for the report and for the coverage lookup (the start of what runs). */
  at: Pos;
  start: number;
  end: number;
  original: string;
  replacement: string;
  operator: string;
}

const SWAPS: Partial<Record<ts.SyntaxKind, { operator: string; to: string[] }>> = {
  [ts.SyntaxKind.EqualsEqualsEqualsToken]: { operator: "EqualityOperator", to: ["!=="] },
  [ts.SyntaxKind.ExclamationEqualsEqualsToken]: { operator: "EqualityOperator", to: ["==="] },
  [ts.SyntaxKind.EqualsEqualsToken]: { operator: "EqualityOperator", to: ["!="] },
  [ts.SyntaxKind.ExclamationEqualsToken]: { operator: "EqualityOperator", to: ["=="] },
  [ts.SyntaxKind.LessThanToken]: { operator: "EqualityOperator", to: ["<=", ">="] },
  [ts.SyntaxKind.LessThanEqualsToken]: { operator: "EqualityOperator", to: ["<", ">"] },
  [ts.SyntaxKind.GreaterThanToken]: { operator: "EqualityOperator", to: [">=", "<="] },
  [ts.SyntaxKind.GreaterThanEqualsToken]: { operator: "EqualityOperator", to: [">", "<"] },
  [ts.SyntaxKind.AmpersandAmpersandToken]: { operator: "LogicalOperator", to: ["||"] },
  [ts.SyntaxKind.BarBarToken]: { operator: "LogicalOperator", to: ["&&"] },
  [ts.SyntaxKind.QuestionQuestionToken]: { operator: "LogicalOperator", to: ["&&"] },
  [ts.SyntaxKind.PlusToken]: { operator: "ArithmeticOperator", to: ["-"] },
  [ts.SyntaxKind.MinusToken]: { operator: "ArithmeticOperator", to: ["+"] },
  [ts.SyntaxKind.AsteriskToken]: { operator: "ArithmeticOperator", to: ["/"] },
  [ts.SyntaxKind.SlashToken]: { operator: "ArithmeticOperator", to: ["*"] },
  [ts.SyntaxKind.PercentToken]: { operator: "ArithmeticOperator", to: ["*"] },
  [ts.SyntaxKind.PlusEqualsToken]: { operator: "AssignmentOperator", to: ["-="] },
  [ts.SyntaxKind.MinusEqualsToken]: { operator: "AssignmentOperator", to: ["+="] },
  [ts.SyntaxKind.AsteriskEqualsToken]: { operator: "AssignmentOperator", to: ["/="] },
  [ts.SyntaxKind.SlashEqualsToken]: { operator: "AssignmentOperator", to: ["*="] },
  [ts.SyntaxKind.AmpersandAmpersandEqualsToken]: { operator: "AssignmentOperator", to: ["||="] },
  [ts.SyntaxKind.BarBarEqualsToken]: { operator: "AssignmentOperator", to: ["&&="] },
  [ts.SyntaxKind.QuestionQuestionEqualsToken]: { operator: "AssignmentOperator", to: ["&&="] },
};

/** Method pairs swapped by the method mutator: `a.every(f)` becomes `a.some(f)`, `Math.min` becomes `Math.max`. */
const METHOD_SWAPS: Record<string, string> = {
  every: "some",
  some: "every",
  startsWith: "endsWith",
  endsWith: "startsWith",
  min: "max",
  max: "min",
  floor: "ceil",
  ceil: "floor",
};

/** Every mutant of one file. */
export function mutantsOf(file: string, text: string): Mutant[] {
  const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const out: Mutant[] = [];
  const posOf = (offset: number): Pos => {
    const { line, character } = source.getLineAndCharacterOfPosition(offset);
    return { line: line + 1, column: character };
  };
  /** `at`: where the mutated code starts running (a binary expression's start, a body's brace). */
  const add = (operator: string, start: number, end: number, replacement: string, at: number) =>
    out.push({
      id: `${start}:${end}:${replacement}`,
      file,
      at: posOf(at),
      start,
      end,
      original: text.slice(start, end),
      replacement,
      operator,
    });
  const forceBoth = (cond: ts.Expression) => {
    // A condition that's already a literal (`while (true)`) only gets the other value.
    const start = cond.getStart(source);
    if (cond.kind !== ts.SyntaxKind.TrueKeyword) add("ConditionalExpression", start, cond.end, "true", start);
    if (cond.kind !== ts.SyntaxKind.FalseKeyword) add("ConditionalExpression", start, cond.end, "false", start);
  };

  const visit = (node: ts.Node) => {
    if (ts.isBinaryExpression(node)) {
      const swap = SWAPS[node.operatorToken.kind];
      if (swap)
        for (const to of swap.to)
          add(swap.operator, node.operatorToken.getStart(source), node.operatorToken.end, to, node.getStart(source));
    } else if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
      add("BooleanLiteral", node.getStart(source), node.end, node.operand.getText(source), node.getStart(source));
    } else if (
      ts.isPrefixUnaryExpression(node) &&
      node.operator === ts.SyntaxKind.MinusToken &&
      !ts.isNumericLiteral(node.operand)
    ) {
      add("UnaryOperator", node.getStart(source), node.end, node.operand.getText(source), node.getStart(source));
    } else if (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) {
      const flip =
        node.operator === ts.SyntaxKind.PlusPlusToken
          ? "--"
          : node.operator === ts.SyntaxKind.MinusMinusToken
            ? "++"
            : null;
      if (flip) {
        const opStart = ts.isPrefixUnaryExpression(node) ? node.getStart(source) : node.operand.end;
        add("UpdateOperator", opStart, opStart + 2, flip, node.getStart(source));
      }
    } else if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
      // Literal true/false, but not one that's a whole condition (the condition mutator covers those).
      const parent = node.parent;
      const isCondition =
        (ts.isIfStatement(parent) || ts.isWhileStatement(parent) || ts.isDoStatement(parent)) &&
        parent.expression === node;
      if (!isCondition)
        add(
          "BooleanLiteral",
          node.getStart(source),
          node.end,
          node.kind === ts.SyntaxKind.TrueKeyword ? "false" : "true",
          node.getStart(source),
        );
    }

    if (ts.isIfStatement(node) || ts.isWhileStatement(node) || ts.isDoStatement(node)) forceBoth(node.expression);
    else if (ts.isConditionalExpression(node)) forceBoth(node.condition);
    else if (ts.isForStatement(node) && node.condition) forceBoth(node.condition);

    if (
      ts.isFunctionLike(node) &&
      (node as ts.FunctionLikeDeclaration).body &&
      ts.isBlock((node as ts.FunctionLikeDeclaration).body!) &&
      ((node as ts.FunctionLikeDeclaration).body as ts.Block).statements.length > 0
    ) {
      const body = (node as ts.FunctionLikeDeclaration).body!;
      add("BlockStatement", body.getStart(source), body.end, "{}", body.getStart(source));
    }

    if (ts.isPropertyAccessExpression(node) && ts.isCallExpression(node.parent) && node.parent.expression === node) {
      const to = METHOD_SWAPS[node.name.text];
      if (to) add("MethodExpression", node.name.getStart(source), node.name.end, to, node.getStart(source));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}

/** The file with one mutant applied. */
export const applyMutant = (text: string, m: Mutant): string =>
  text.slice(0, m.start) + m.replacement + text.slice(m.end);
