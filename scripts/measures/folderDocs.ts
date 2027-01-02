// Every source folder explains itself (architecture-standards §9): the folders that must carry a CLAUDE.md, the
// file names a doc mentions, and the files a doc leaves out. Used by tests/config/folderDocs.test.ts (which holds
// the lists of folders not there yet) and by the measures (how many folders still lack a complete doc).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

/** The layers whose folders each carry a doc. `src/app` is one doc: its folders are routes. */
export const DOC_ROOTS = ["src/components", "src/domain", "src/server", "src/hooks", "src/data", "src/content"];

const SKIP = new Set(["node_modules", ".next", ".git", "test-results", "playwright-report", "coverage"]);
const CODE = /\.(tsx?|mjs)$/;

/** A folder and every folder under it. */
export function dirs(root: string, dir: string): string[] {
  return [
    dir,
    ...readdirSync(join(root, dir)).flatMap((name) => {
      const path = join(dir, name);
      return !SKIP.has(name) && statSync(join(root, path)).isDirectory() ? dirs(root, path) : [];
    }),
  ];
}

/** The files (not folders) directly in a folder. */
export function filesIn(root: string, dir: string): string[] {
  return readdirSync(join(root, dir)).filter((name) => statSync(join(root, dir, name)).isFile());
}

/** Every file under the repo, by name, for docs that mention a file without its folder. */
export function allNames(root: string): Set<string> {
  const names = new Set<string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(join(root, dir))) {
      if (SKIP.has(name)) continue;
      const path = join(dir, name);
      if (statSync(join(root, path)).isDirectory()) walk(path);
      else names.add(name);
    }
  };
  walk(".");
  return names;
}

/** The folders that must carry a doc: each layer folder, and every folder in it that holds code. */
export function codeFolders(root: string): string[] {
  return DOC_ROOTS.flatMap((top) =>
    dirs(root, top).filter((dir) => dir === top || filesIn(root, dir).some((name) => CODE.test(name))),
  );
}

/** Every doc the name check reads: the root ones and each CLAUDE.md in src/. */
export function docs(root: string): string[] {
  const inSrc = dirs(root, "src")
    .filter((dir) => existsSync(join(root, dir, "CLAUDE.md")))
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

/** The files in `dir` (other than its doc) that its CLAUDE.md doesn't name; every file if there's no doc. */
export function unnamedIn(root: string, dir: string): string[] {
  const files = filesIn(root, dir).filter((name) => name !== "CLAUDE.md");
  const doc = join(root, dir, "CLAUDE.md");
  return existsSync(doc) ? unnamedFiles(files, readFileSync(doc, "utf8")) : files;
}

/** Folders that must carry a doc and have none, and folders whose doc leaves files out. */
export function undocumentedFolders(root: string): { missing: string[]; partial: string[] } {
  const folders = codeFolders(root);
  const missing = folders.filter((dir) => !existsSync(join(root, dir, "CLAUDE.md")));
  const partial = folders.filter((dir) => existsSync(join(root, dir, "CLAUDE.md")) && unnamedIn(root, dir).length > 0);
  return { missing, partial };
}
