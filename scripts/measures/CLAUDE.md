# scripts/measures/: the numbers the code is held to

The measures of architecture-standards §10, and the ratchet that keeps each one moving the good way. Limits live in `measures.json` at the repo root; `npm run measures` checks them, `npm run measures -- --write` moves the ones that improved. Tooling only: nothing in `src/` imports this folder. Tests: `tests/config/measures/`.

| File | Holds |
|---|---|
| `measures.ts` | The command: gathers every measure, judges it against `measures.json`, prints the coverage table and the verdicts, writes improved limits with `--write`, lists the files behind the counts with `--files` |
| `ratchet.ts` | The rule: a measure worse than its limit fails; one better by a step (a tenth of a point, or one) must have its limit moved; coverage allows 0.1 of a point of noise; writing never lowers a limit |
| `coverage.ts` | Coverage per layer (`api`, `app`, `components`, `hooks`, `data`, `server`, `domain`, `content`) over every measured file in `src/`; a file no test reached counts in full, uncovered |
| `codePoints.ts` | What coverage counts in a file, from its TypeScript: functions with a body, branch arms, statement lines |
| `v8Coverage.ts` | Reads the raw V8 coverage `scripts/test/run.ts --coverage` leaves in `coverage/v8` and says whether any test process ran a code point, through the source map |
| `codeMeasures.ts` | The measures read from the code: oversized files, duplication (jscpd, `.jscpd.json`), layer and kit exceptions, hard-coded colours, `eslint-disable` comments, open violations, inventory gaps, folder docs, mode branches |
| `kitClasses.ts` | The kit's lint rule read from `.eslintrc.json` (its pattern, its font list, its exceptions), the layer exceptions, and counting the strings that set a font or size; shared with `tests/config/kitLint.test.ts` |
| `mutation.ts` | `npm run mutation`: mutation testing for `src/domain` (by hand, never in CI): which tests execute each mutant, then each mutant tried in a worker's copy of the repo; results cached; `--write` records `tests/MUTATION.md` and the floor |
| `mutants.ts` | The mutants of a file, read from its TypeScript (Stryker's main operators), and applying one |
| `mutationReport.ts` | The stable 1-in-N sample, the report (`tests/MUTATION.md`) and its score read back |
| `hardCodedColors.ts` | Colours written into UI code (palette classes, hex values, colour functions) instead of the kit's theme tokens, outside the kit, the API and share images (react-standards §12, "Light and dark") |
| `modeBranches.ts` | Branches on a game's mode outside that mode's own files (architecture-standards §8) |
| `folderDocs.ts` | Which folders must carry a CLAUDE.md, the file names a doc mentions and the files it leaves out; shared with `tests/config/folderDocs.test.ts` |
