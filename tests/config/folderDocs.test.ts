/**
 * Configuration: every source folder explains itself (architecture-standards §9). Each folder that holds code has a
 * CLAUDE.md, every file a doc names exists, and every file in a folder is named in its doc, so the docs can't drift
 * from the code. Folders not there yet are listed below; the lists only shrink. Not behavior tests.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";

const ROOT = process.cwd();

/** The layers whose folders each carry a doc. `src/app` is one doc: its folders are routes. */
const DOC_ROOTS = ["src/components", "src/domain", "src/server", "src/hooks", "src/data", "src/content"];

/** Folders with code and no CLAUDE.md yet. Write the doc, then remove the folder here. */
const MISSING_DOC = new Set<string>([
  "src/components/admin",
  "src/components/draft",
  "src/components/franchise",
  "src/components/group",
  "src/components/home",
  "src/components/modes",
  "src/components/play",
  "src/components/players",
  "src/components/profile",
  "src/components/progression",
  "src/components/results",
  "src/components/shop",
  "src/components/site",
  "src/components/social",
  "src/components/ui",
  "src/domain/account",
  "src/domain/cpu",
  "src/domain/draft",
  "src/domain/modes",
  "src/domain/players",
  "src/domain/progression",
  "src/domain/pvp",
  "src/domain/recap",

  "src/domain/simulation",
  "src/domain/site",
  "src/server/share",
]);

/** Folders whose doc doesn't yet name every file in them. Complete the doc, then remove the folder here. */
const PARTIAL_DOC = new Set<string>(["src/data", "src/hooks", "src/server"]);

const SKIP = new Set(["node_modules", ".next", ".git", "test-results", "playwright-report", "coverage"]);
const CODE = /\.(tsx?|mjs)$/;

function dirs(dir: string): string[] {
  return [
    dir,
    ...readdirSync(join(ROOT, dir)).flatMap((name) => {
      const path = join(dir, name);
      return !SKIP.has(name) && statSync(join(ROOT, path)).isDirectory() ? dirs(path) : [];
    }),
  ];
}

function filesIn(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).filter((name) => statSync(join(ROOT, dir, name)).isFile());
}

/** Every file under the repo, by name, for docs that mention a file without its folder. */
function allNames(): Set<string> {
  const names = new Set<string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(join(ROOT, dir))) {
      if (SKIP.has(name)) continue;
      const path = join(dir, name);
      if (statSync(join(ROOT, path)).isDirectory()) walk(path);
      else names.add(name);
    }
  };
  walk(".");
  return names;
}

/** The folders that must carry a doc: each layer folder, and every folder in it that holds code. */
function codeFolders(): string[] {
  return DOC_ROOTS.flatMap((root) =>
    dirs(root).filter((dir) => dir === root || filesIn(dir).some((name) => CODE.test(name))),
  );
}

function docs(): string[] {
  const inSrc = dirs("src")
    .filter((dir) => existsSync(join(ROOT, dir, "CLAUDE.md")))
    .map((dir) => join(dir, "CLAUDE.md"));
  return ["CLAUDE.md", "README.md", "db/CLAUDE.md", ...inSrc];
}

/** Backticked file names in a doc: `poolIndex.generated.ts`, `kit/Eyebrow.tsx`, `@/domain/rng.ts`. Globs and placeholders (`use*.ts`, `YYYY-MM-DD-…sql`) aren't names. */
export function fileNamesIn(text: string): string[] {
  return Array.from(text.matchAll(/`([^`\s]+)`/g), (m) => m[1].replace(/[:#].*$/, "")).filter(
    (token) => /^[\w@.()[\]/-]+\.(tsx?|mjs|json|sql|md|css)$/.test(token) && !/[*<>…]|YYYY/.test(token),
  );
}

/** Whether a name a doc mentions exists: a path from the repo, `src/` or the doc's folder, or a bare name anywhere. */
export function nameExists(
  name: string,
  docDir: string,
  names: Set<string>,
  exists: (path: string) => boolean,
): boolean {
  if (!name.includes("/")) return names.has(name);
  const path = name.replace(/^@\//, "src/");
  return [path, join("src", path), join(docDir, path), join(dirname(docDir), path)].some(exists);
}

/** The files in a folder its doc doesn't name (by file name, or the name without its extension). */
export function unnamedFiles(files: string[], doc: string): string[] {
  const words = new Set(Array.from(doc.matchAll(/[\w-]+(?:\.[\w-]+)*/g), (m) => m[0]));
  return files.filter((file) => !words.has(file) && !words.has(file.replace(/\.\w+$/, "")));
}

test("config: every folder that holds code has a CLAUDE.md (architecture-standards §9)", () => {
  const missing = codeFolders().filter((dir) => !existsSync(join(ROOT, dir, "CLAUDE.md")) && !MISSING_DOC.has(dir));
  assert.deepEqual(missing, [], "write a CLAUDE.md for each folder listed");
});

test("config: the folders listed as missing a doc still miss one (the list only shrinks)", () => {
  const written = Array.from(MISSING_DOC).filter((dir) => existsSync(join(ROOT, dir, "CLAUDE.md")));
  assert.deepEqual(written, [], "these folders have a doc now: remove them from MISSING_DOC");
});

test("config: every file a doc names exists", () => {
  const names = allNames();
  const stale = docs().flatMap((doc) =>
    fileNamesIn(readFileSync(join(ROOT, doc), "utf8"))
      .filter((name) => !nameExists(name, dirname(doc), names, (path) => existsSync(join(ROOT, path))))
      .map((name) => `${doc}: ${name}`),
  );
  assert.deepEqual(stale, [], "these docs name files that don't exist");
});

test("config: every file in a folder with a doc is named in it", () => {
  const unnamed = codeFolders()
    .filter((dir) => existsSync(join(ROOT, dir, "CLAUDE.md")) && !PARTIAL_DOC.has(dir))
    .flatMap((dir) => {
      const doc = readFileSync(join(ROOT, dir, "CLAUDE.md"), "utf8");
      const files = filesIn(dir).filter((name) => name !== "CLAUDE.md");
      return unnamedFiles(files, doc).map((file) => `${dir}/${file}`);
    });
  assert.deepEqual(unnamed, [], "name each file in its folder's CLAUDE.md");
});

test("config: the folders listed as partly documented are still partly documented (the list only shrinks)", () => {
  const complete = Array.from(PARTIAL_DOC).filter((dir) => {
    if (!existsSync(join(ROOT, dir, "CLAUDE.md"))) return false;
    const files = filesIn(dir).filter((name) => name !== "CLAUDE.md");
    return unnamedFiles(files, readFileSync(join(ROOT, dir, "CLAUDE.md"), "utf8")).length === 0;
  });
  assert.deepEqual(complete, [], "these docs name every file now: remove them from PARTIAL_DOC");
});

test("config: the checks catch a missing name, a stale name and an unnamed file (they aren't passing by matching nothing)", () => {
  const doc = "Holds `Eyebrow.tsx`, `kit/IconAction.tsx`, `Gone.tsx`, `ui/Nope.tsx` and `use*.ts`. Also Board.";
  assert.deepEqual(fileNamesIn(doc), ["Eyebrow.tsx", "kit/IconAction.tsx", "Gone.tsx", "ui/Nope.tsx"]);
  const names = new Set(["Eyebrow.tsx", "IconAction.tsx"]);
  const real = new Set(["src/components/kit/IconAction.tsx"]);
  const found = fileNamesIn(doc).filter((name) => nameExists(name, "src/components", names, (path) => real.has(path)));
  assert.deepEqual(found, ["Eyebrow.tsx", "kit/IconAction.tsx"]);
  assert.deepEqual(unnamedFiles(["Eyebrow.tsx", "Board.tsx", "Chip.tsx"], doc), ["Chip.tsx"]);
});
