/**
 * Configuration: every source folder explains itself (architecture-standards §9). Each folder that holds code has a
 * CLAUDE.md, every file a doc names exists, and every file in a folder is named in its doc, so the docs can't drift
 * from the code. Folders not there yet are listed below; the lists only shrink. Not behavior tests.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import {
  allNames,
  codeFolders,
  docs,
  fileNamesIn,
  nameExists,
  unnamedFiles,
  unnamedIn,
} from "../../scripts/measures/folderDocs";

const ROOT = process.cwd();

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

test("config: every folder that holds code has a CLAUDE.md (architecture-standards §9)", () => {
  const missing = codeFolders(ROOT).filter((dir) => !existsSync(join(ROOT, dir, "CLAUDE.md")) && !MISSING_DOC.has(dir));
  assert.deepEqual(missing, [], "write a CLAUDE.md for each folder listed");
});

test("config: the folders listed as missing a doc still miss one (the list only shrinks)", () => {
  const written = Array.from(MISSING_DOC).filter((dir) => existsSync(join(ROOT, dir, "CLAUDE.md")));
  assert.deepEqual(written, [], "these folders have a doc now: remove them from MISSING_DOC");
});

test("config: every file a doc names exists", () => {
  const names = allNames(ROOT);
  const stale = docs(ROOT).flatMap((doc) =>
    fileNamesIn(readFileSync(join(ROOT, doc), "utf8"))
      .filter((name) => !nameExists(name, dirname(doc), names, (path) => existsSync(join(ROOT, path))))
      .map((name) => `${doc}: ${name}`),
  );
  assert.deepEqual(stale, [], "these docs name files that don't exist");
});

test("config: every file in a folder with a doc is named in it", () => {
  const unnamed = codeFolders(ROOT)
    .filter((dir) => existsSync(join(ROOT, dir, "CLAUDE.md")) && !PARTIAL_DOC.has(dir))
    .flatMap((dir) => unnamedIn(ROOT, dir).map((file) => `${dir}/${file}`));
  assert.deepEqual(unnamed, [], "name each file in its folder's CLAUDE.md");
});

test("config: the folders listed as partly documented are still partly documented (the list only shrinks)", () => {
  const complete = Array.from(PARTIAL_DOC).filter(
    (dir) => existsSync(join(ROOT, dir, "CLAUDE.md")) && unnamedIn(ROOT, dir).length === 0,
  );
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
