// The kit's lint rule (react-standards §12), read from where it's defined: `.eslintrc.json`'s no-restricted-syntax
// selector. Outside src/components/kit (and ui/, while it moves into the kit) a string may not hold a font role
// (`font-label`…) or a text size (`text-xs`…, `text-[15px]`); files that still do are listed in an override that
// turns the rule off, and the list only shrinks. Used by tests/config/kitLint.test.ts and the measures.
import ts from "typescript";

interface Override {
  files?: string[];
  excludedFiles?: string[];
  rules?: Record<string, unknown>;
}

const overridesOf = (eslintrc: string): Override[] =>
  ((JSON.parse(eslintrc) as { overrides?: Override[] }).overrides ?? []).filter(Boolean);

/** The regex the rule refuses strings by, as written in its selector (`Literal[value=/…/]`). */
export function kitRuleRegex(eslintrc: string): RegExp {
  for (const o of overridesOf(eslintrc)) {
    const rule = o.rules?.["no-restricted-syntax"];
    if (!Array.isArray(rule)) continue;
    for (const entry of rule.slice(1) as { selector?: string }[]) {
      const m = /^Literal\[value=\/(.+)\/\]$/.exec(entry.selector ?? "");
      if (m) return new RegExp(m[1]);
    }
  }
  throw new Error(".eslintrc.json has no kit rule (no-restricted-syntax on Literal values)");
}

/** The font roles the rule names, from its `font-(a|b|…)` group. */
export function kitRuleFonts(eslintrc: string): string[] {
  const m = /font-\(([\w|]+)\)/.exec(kitRuleRegex(eslintrc).source);
  return m ? m[1].split("|") : [];
}

/** The files listed as not yet moved onto the kit (the rule is off for them), as plain paths. */
export function kitExceptionFiles(eslintrc: string): string[] {
  return overridesOf(eslintrc)
    .filter((o) => o.rules?.["no-restricted-syntax"] === "off")
    .flatMap((o) => o.files ?? [])
    .map((f) => f.replace(/\\([()[\]])/g, "$1"));
}

/** Files named one by one in the overrides that list exceptions to a layer rule (the import rules). */
export function layerExceptionFiles(eslintrc: string): string[] {
  return overridesOf(eslintrc)
    .filter((o) => o.rules?.["@typescript-eslint/no-restricted-imports"] !== undefined)
    .flatMap((o) => (o.files ?? []).filter((f) => !f.includes("*")));
}

/** The rule's scope: where strings may not set a font or a size. */
export const inKitRuleScope = (path: string): boolean =>
  /^src\/(components|app)\//.test(path) &&
  !path.startsWith("src/components/kit/") &&
  !path.startsWith("src/components/ui/") &&
  /\.tsx?$/.test(path);

/** How many strings in a file set a font role or a text size, counted as ESLint does (each string once). */
export function handStyledStrings(path: string, text: string, re: RegExp): number {
  const kind = path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  let n = 0;
  const visit = (node: ts.Node) => {
    if (
      (ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)) &&
      re.test(node.text)
    )
      n++;
    ts.forEachChild(node, visit);
  };
  visit(source);
  return n;
}
