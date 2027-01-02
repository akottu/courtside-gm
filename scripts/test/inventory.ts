// The test inventory (docs/standards/testing-standards.md §7): every action a
// player or the server can take, read from the code, with the tests that reach
// it and whether its happy, sad and invalid paths are tested.
//
//   npm run test:inventory            # check tests/INVENTORY.md is complete and current
//   npm run test:inventory -- --write # add new actions, drop removed ones, refresh the Tests column
//
// Actions come from:
//   - API routes: each exported method, plus each operation it branches on
//     (`switch (body.op)`, `body.action === "…"`, `body.kind`, `body.flow`,
//     `params.get("view")`), including the ops of the handler it delegates to;
//   - pages: every src/app/**/page.tsx;
//   - game rules: every exported function in src/domain;
//   - state: every exported `use…` hook in src/hooks;
//   - the UI kit: every part in src/components/kit (each one role on screen, used everywhere);
//   - the database: every function and table in db/schema.
// The Tests column is found from the code (the test files that import the rule,
// reach the route and name the op, visit the page, or name the function or
// table); Happy / Sad / Invalid are written by people: `yes`, `missing`,
// `n/a: <reason>`, or `unreviewed` (not yet classified; the check fails on it).
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import ts from "typescript";
import * as G from "../../tests/helpers/guardsApi";

const ROOT = join(__dirname, "../..");
const INVENTORY = "tests/INVENTORY.md";
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

function walk(dir: string): string[] {
  if (!existsSync(join(ROOT, dir))) return [];
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const p = join(dir, name);
    return statSync(join(ROOT, p)).isDirectory() ? walk(p) : [p];
  });
}

interface Action {
  kind: "api" | "page" | "rule" | "hook" | "kit" | "db";
  /** Section heading the row sits under. */
  area: string;
  /** Unique, stable: the row's first cell. */
  id: string;
  tests: string[];
}

// ── Test files and what they reach ───────────────────────────────────────────

const testFiles = ["unit", "config", "db", "ui", "api", "e2e"].flatMap((k) =>
  walk(`tests/${k}`).filter((f) => /\.test\.tsx?$/.test(f) || (k === "e2e" && /\.mjs$/.test(f))),
);
const text = new Map(testFiles.map((f) => [f, read(f)]));

const EXTENSIONS = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];
function resolve(spec: string, from: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join("src", spec.slice(2));
  else if (spec.startsWith(".")) base = join(dirname(from), spec);
  else return null;
  for (const ext of EXTENSIONS) {
    const p = base + ext;
    if (existsSync(join(ROOT, p)) && statSync(join(ROOT, p)).isFile()) return p;
  }
  return null;
}

/** Names a test file imports directly from each module: module path → names (`default` for a default import). */
function directImports(file: string): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const m of Array.from(
    text.get(file)!.matchAll(/import\s+(?!type\b)([A-Za-z_$][\w$]*)\s*(?:,\s*\{[^}]*\})?\s*from\s*["']([^"']+)["']/g),
  )) {
    const target = resolve(m[2], file);
    if (target) out.set(target, (out.get(target) ?? new Set<string>()).add("default"));
  }
  for (const m of Array.from(
    text.get(file)!.matchAll(/import\s+(?:type\s+)?(?:[A-Za-z_$][\w$]*\s*,\s*)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g),
  )) {
    const target = resolve(m[2], file);
    if (!target) continue;
    const names = out.get(target) ?? new Set<string>();
    for (const part of m[1].split(",")) {
      const name = part
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/)[0]
        .trim();
      if (name) names.add(name);
    }
    out.set(target, names);
  }
  return out;
}
const imports = new Map(testFiles.map((f) => [f, directImports(f)]));

/** Every file a test reaches through @/ and relative imports (and dynamic `import("@/…")`). */
const reachCache = new Map<string, string[]>();
function importsOf(file: string): string[] {
  let found = reachCache.get(file);
  if (!found) {
    const src = file.startsWith("tests/") && text.has(file) ? text.get(file)! : read(file);
    found = Array.from(src.matchAll(/(?:from\s+|import\s*\(\s*)["']([^"']+)["']/g))
      .map((m) => resolve(m[1], file))
      .filter((p): p is string => p !== null);
    reachCache.set(file, found);
  }
  return found;
}
function reaches(test: string): Set<string> {
  const seen = new Set<string>([test]);
  const todo = [test];
  for (let f = todo.pop(); f !== undefined; f = todo.pop()) {
    for (const d of importsOf(f)) {
      if (seen.has(d)) continue;
      seen.add(d);
      todo.push(d);
    }
  }
  return seen;
}
const reach = new Map(testFiles.map((f) => [f, reaches(f)]));
/** A table named as SQL or the data API names it (not the plain English word). */
const namesTable = (t: string) =>
  new RegExp(`(public\\.|from\\(\\s*["'\`]|\\b(from|into|update|table|on)\\s+)${t}\\b|["'\`]${t}["'\`]`, "i");
/** A database function called or named: `fn(` or "fn" (rpc), or public.fn. */
const namesFunction = (fn: string) => new RegExp(`\\b${fn}\\s*\\(|["'\`]${fn}["'\`]|public\\.${fn}\\b`);

// ── Actions from the code ────────────────────────────────────────────────────

const METHODS = ["GET", "POST", "PATCH", "PUT", "DELETE"];
/** Routes that hand their body to a server handler: the handler's `switch (body.op)` cases are the route's ops. */
const DELEGATES: Record<string, { file: string; fn: string }> = {
  "src/app/api/match/route.ts": { file: "src/server/matchServer.ts", fn: "handleMatch" },
  "src/app/api/group/route.ts": { file: "src/server/groupOps.ts", fn: "handleGroup" },
};
const DISCRIMINATOR = /(?:\bbody\??\.(op|action|kind|flow)|\bparams\.get\(\s*"(view)"\s*\))$/;

function parse(file: string) {
  return ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
}

/** Ops a function body branches on: `switch (x.op) { case "a": … }` and `body.kind === "a"`. */
function opsIn(node: ts.Node): { key: string; op: string }[] {
  const out: { key: string; op: string }[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isSwitchStatement(n)) {
      const key = /\.(op|action|kind|flow)$/.exec(n.expression.getText())?.[1];
      if (key)
        for (const c of n.caseBlock.clauses)
          if (ts.isCaseClause(c) && ts.isStringLiteral(c.expression)) out.push({ key, op: c.expression.text });
    }
    if (
      ts.isBinaryExpression(n) &&
      [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(n.operatorToken.kind)
    ) {
      for (const [side, other] of [
        [n.left, n.right],
        [n.right, n.left],
      ] as const) {
        const m = DISCRIMINATOR.exec(side.getText());
        if (m && ts.isStringLiteral(other)) out.push({ key: m[1] ?? m[2], op: other.text });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return out;
}

function exportedFunctions(sf: ts.SourceFile): Map<string, ts.Node> {
  const out = new Map<string, ts.Node>();
  const exported = (n: ts.Node) =>
    ts.canHaveModifiers(n) && (ts.getModifiers(n) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name && exported(st)) out.set(st.name.text, st);
    if (ts.isVariableStatement(st) && exported(st))
      for (const d of st.declarationList.declarations)
        if (
          ts.isIdentifier(d.name) &&
          d.initializer &&
          (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))
        )
          out.set(d.name.text, d.initializer);
        // `export const POST = GET`: the same handler under another name.
        else if (
          ts.isIdentifier(d.name) &&
          d.initializer &&
          ts.isIdentifier(d.initializer) &&
          out.has(d.initializer.text)
        )
          out.set(d.name.text, out.get(d.initializer.text)!);
  }
  return out;
}

function apiActions(): Action[] {
  const out: Action[] = [];
  // Which guard files check a handler: the same rules the guard tests use to pick their routes.
  const guarded = new Set(G.guarded().map((h) => h.label));
  const signedIn = new Set(G.signedIn().map((h) => h.label));
  const guardsFor = (label: string, path: string, method: string, file: string) =>
    [
      guarded.has(label) && "tests/api/guards/noCredentials.test.ts",
      signedIn.has(label) && "tests/api/guards/badToken.test.ts",
      guarded.has(label) && G.isAdmin(file) && "tests/api/guards/admin.test.ts",
      G.isCron(file) && "tests/api/guards/cron.test.ts",
      G.isPublic(path, method as G.Method) && "tests/api/guards/publicList.test.ts",
      G.KNOWN_GAPS.has(label) && "tests/api/guards/knownGaps.test.ts",
    ].filter((f): f is string => typeof f === "string" && text.has(f));
  /** api/<route>/<op>.test.ts: a file tests the op its name says (buyPool → kind=pool). */
  const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const namesOp = (test: string, op: string) =>
    squash(
      test
        .split("/")
        .pop()!
        .replace(/\.test\.ts$/, ""),
    ).includes(squash(op));
  const routes = walk("src/app/api").filter((f) => f.endsWith("/route.ts"));
  for (const file of routes.sort((a, b) => dirname(a).localeCompare(dirname(b)))) {
    const path = "/" + dirname(file).replace(/^src\/app\//, "");
    const fns = exportedFunctions(parse(file));
    const delegate = DELEGATES[file];
    // A test of this route imports it itself (helpers that call it to set up other tests don't count).
    const routeSpec = `@/app/api${path.slice("/api".length)}/route`;
    const reachers = testFiles.filter((t) => t.startsWith("tests/api/") && text.get(t)!.includes(`"${routeSpec}"`));
    for (const method of METHODS.filter((m) => fns.has(m))) {
      const body = fns.get(method)!;
      const callers = reachers.filter((t) => new RegExp(`\\b${method}\\b`).test(text.get(t)!));
      let ops = opsIn(body);
      if (delegate && body.getText().includes(delegate.fn)) {
        const handler = exportedFunctions(parse(delegate.file)).get(delegate.fn);
        if (!handler) throw new Error(`${delegate.file} has no exported ${delegate.fn}`);
        ops = ops.concat(opsIn(handler));
      }
      const area = `API ${path}`;
      const seen = new Set<string>();
      const opRows = ops.filter(({ key, op }) => !seen.has(`${key}=${op}`) && seen.add(`${key}=${op}`));
      const opTests = (op: string) => callers.filter((t) => namesOp(t, op)).sort();
      // The route itself: who may call it, the body's shape, an unknown op.
      const claimed = new Set(opRows.flatMap(({ op }) => opTests(op)));
      const label = `${method} ${path}`;
      out.push({
        kind: "api",
        area,
        id: label,
        tests: [...guardsFor(label, path, method, file), ...callers.filter((t) => !claimed.has(t))].sort(),
      });
      for (const { key, op } of opRows)
        out.push({ kind: "api", area, id: `${label} ${key}=${op}`, tests: opTests(op) });
    }
  }
  return out;
}

function pageActions(): Action[] {
  const e2e = testFiles.filter((f) => f.startsWith("tests/e2e/"));
  return walk("src/app")
    .filter((f) => f.endsWith("/page.tsx"))
    .map((f) => {
      const path =
        "/" +
        dirname(f)
          .replace(/^src\/app\/?/, "")
          .split("/")
          .filter((seg) => seg && !/^\(.*\)$/.test(seg))
          .join("/");
      const pattern = path.replace(/[.*+?^${}()|\\]/g, "\\$&").replace(/\[[^\]]+\]/g, "[^/\"'`?]+");
      const visits = new RegExp(`(["'\`]|\\})${pattern}(["'\`?])`);
      return {
        kind: "page" as const,
        area: "Pages",
        id: `page ${path}`,
        tests: e2e.filter((t) => visits.test(text.get(t)!)).sort(),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

function ruleActions(): Action[] {
  const out: Action[] = [];
  const files = walk("src/domain")
    .filter((f) => /\.tsx?$/.test(f) && !f.includes(".generated."))
    .sort();
  for (const file of files) {
    const area = `Game rules: ${dirname(file).replace(/^src\/domain\/?/, "") || "top level"}`;
    const mod = relative("src/domain", file);
    for (const name of Array.from(exportedFunctions(parse(file)).keys()).sort()) {
      // Configuration tests check data, not behavior (testing standards §8), so they don't count for a rule.
      const tests = testFiles
        .filter((t) => !t.startsWith("tests/config/") && imports.get(t)!.get(file)?.has(name))
        .sort();
      out.push({ kind: "rule", area, id: `${mod} ${name}`, tests });
    }
  }
  return out.sort((x, y) => x.area.localeCompare(y.area) || x.id.localeCompare(y.id));
}

/** What a test file imports from `file`, minus configuration tests (they check data, not behavior). */
const testsImporting = (file: string, name: string) =>
  testFiles.filter((t) => !t.startsWith("tests/config/") && imports.get(t)!.get(file)?.has(name)).sort();

function hookActions(): Action[] {
  return walk("src/hooks")
    .filter((f) => /\.tsx?$/.test(f))
    .sort()
    .flatMap((file) =>
      Array.from(exportedFunctions(parse(file)).keys())
        .filter((name) => /^use[A-Z]/.test(name))
        .sort()
        .map((name) => ({
          kind: "hook" as const,
          area: "State: hooks",
          id: `${relative("src/hooks", file)} ${name}`,
          tests: testsImporting(file, name),
        })),
    );
}

function kitActions(): Action[] {
  return walk("src/components/kit")
    .filter((f) => f.endsWith(".tsx"))
    .sort()
    .map((file) => ({
      kind: "kit" as const,
      area: "UI kit",
      id: `kit/${relative("src/components/kit", file).replace(/\.tsx$/, "")}`,
      tests: testsImporting(file, "default"),
    }));
}

function dbActions(): Action[] {
  const out: Action[] = [];
  const dbTests = testFiles.filter((f) => f.startsWith("tests/db/") || f.startsWith("tests/api/"));
  for (const file of walk("db/schema")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    const sql = read(file);
    const area = `Database: ${file.replace(/^db\/schema\//, "")}`;
    const fns = new Set(
      Array.from(sql.matchAll(/create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?(\w+)/gi)).map((m) => m[1]),
    );
    const tables = new Set(
      Array.from(sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)/gi)).map((m) => m[1]),
    );
    for (const t of Array.from(tables).sort())
      out.push({
        kind: "db",
        area,
        id: `table ${t}`,
        tests: dbTests.filter((f) => f.startsWith("tests/db/") && namesTable(t).test(text.get(f)!)).sort(),
      });
    for (const fn of Array.from(fns).sort())
      out.push({
        kind: "db",
        area,
        id: `function ${fn}()`,
        tests: dbTests.filter((f) => f.startsWith("tests/db/") && namesFunction(fn).test(text.get(f)!)).sort(),
      });
  }
  return out;
}

// ── The inventory file ───────────────────────────────────────────────────────

interface Row {
  happy: string;
  sad: string;
  invalid: string;
  note: string;
}
const ROW = /^\| `([^`]+)` \| ([^|]*) \| ([^|]*) \| ([^|]*) \| ([^|]*) \| ([^|]*) \|$/;
const VALID = (cell: string) => /^(yes|missing|unreviewed|n\/a: .+)$/.test(cell);

function readInventory(): Map<string, Row> {
  const rows = new Map<string, Row>();
  if (!existsSync(join(ROOT, INVENTORY))) return rows;
  for (const line of read(INVENTORY).split("\n")) {
    const m = ROW.exec(line);
    if (m) rows.set(m[1], { happy: m[3].trim(), sad: m[4].trim(), invalid: m[5].trim(), note: m[6].trim() });
  }
  return rows;
}

const link = (f: string) => `[${f.replace(/^tests\//, "")}](${relative("tests", f)})`;

function render(actions: Action[], rows: Map<string, Row>): string {
  const cells = (a: Action) =>
    rows.get(a.id) ??
    (a.tests.length === 0
      ? { happy: "missing", sad: "missing", invalid: "missing", note: "" }
      : { happy: "unreviewed", sad: "unreviewed", invalid: "unreviewed", note: "" });
  const count = (pred: (r: Row) => boolean) => actions.filter((a) => pred(cells(a))).length;
  const full = count((r) => [r.happy, r.sad, r.invalid].every((c) => c === "yes" || c.startsWith("n/a")));
  const anyMissing = count((r) => [r.happy, r.sad, r.invalid].includes("missing"));
  const unreviewed = count((r) => [r.happy, r.sad, r.invalid].includes("unreviewed"));

  const lines = [
    "# Test inventory",
    "",
    "Every action a player or the server can take, read from the code, and the tests that cover it ([testing standards §7](../docs/standards/testing-standards.md#7-the-test-inventory)).",
    "",
    "- **Generated and checked by `scripts/test/inventory.ts`.** `npm run test:inventory` fails when an action in the code has no row, a row's action is gone, the Tests column is out of date, or a path is `unreviewed`. `npm run test:inventory -- --write` adds and removes rows and refreshes the Tests column; it keeps Happy / Sad / Invalid.",
    "- **Tests** (generated): the test files that import the rule, reach the route and name the op, visit the page, or name the database function or table. Guard tests (`api/guards/`) cover every route's refusal of callers without credentials.",
    "- **Happy / Sad / Invalid** (written by people): `yes` when a test in the Tests column checks that path, `missing`, or `n/a: <reason>` when the path can't happen. **Notes** (written by people): anything a reader needs, e.g. “only reached through X”.",
    "",
    `**${actions.length} actions: ${full} have all three paths, ${anyMissing} are missing at least one, ${unreviewed} are unreviewed.**`,
  ];
  let area = "";
  for (const a of actions) {
    if (a.area !== area) {
      area = a.area;
      lines.push(
        "",
        `## ${area}`,
        "",
        "| Action | Tests | Happy | Sad | Invalid | Notes |",
        "|---|---|---|---|---|---|",
      );
    }
    const c = cells(a);
    lines.push(
      `| \`${a.id}\` | ${a.tests.map(link).join(", ") || "none"} | ${c.happy} | ${c.sad} | ${c.invalid} | ${c.note} |`,
    );
  }
  return lines.join("\n") + "\n";
}

const actions = [
  ...apiActions(),
  ...pageActions(),
  ...ruleActions(),
  ...hookActions(),
  ...kitActions(),
  ...dbActions(),
];
const dupes = actions.map((a) => a.id).filter((id, i, all) => all.indexOf(id) !== i);
if (dupes.length) throw new Error(`Two actions share an id: ${dupes.join(", ")}`);

const rows = readInventory();
const expected = render(actions, rows);

if (process.argv.includes("--write")) {
  writeFileSync(join(ROOT, INVENTORY), expected);
  console.log(expected.split("\n").find((l) => l.startsWith("**")));
  process.exit(0);
}

const problems: string[] = [];
const ids = new Set(actions.map((a) => a.id));
for (const a of actions) if (!rows.has(a.id)) problems.push(`not in the inventory: ${a.id}`);
for (const id of Array.from(rows.keys())) if (!ids.has(id)) problems.push(`no longer in the code: ${id}`);
for (const [id, r] of Array.from(rows.entries()))
  for (const [path, cell] of Object.entries({ happy: r.happy, sad: r.sad, invalid: r.invalid })) {
    if (!VALID(cell)) problems.push(`${id}: ${path} is "${cell}" (yes, missing or n/a: <reason>)`);
    else if (cell === "unreviewed") problems.push(`${id}: ${path} is unreviewed`);
  }
for (const a of actions) {
  const r = rows.get(a.id);
  if (r && a.tests.length === 0 && [r.happy, r.sad, r.invalid].includes("yes"))
    problems.push(`${a.id}: marked tested, but no test reaches it`);
}
if (problems.length === 0 && read(INVENTORY) !== expected) problems.push("the Tests column or summary is out of date");

if (problems.length) {
  const shown = problems.slice(0, 40);
  console.error(`tests/INVENTORY.md is out of date (${problems.length} problems):\n  ${shown.join("\n  ")}`);
  if (problems.length > shown.length) console.error(`  … and ${problems.length - shown.length} more`);
  console.error("Run `npm run test:inventory -- --write`, then fill in Happy / Sad / Invalid for new rows.");
  process.exit(1);
}
console.log(expected.split("\n").find((l) => l.startsWith("**")));
