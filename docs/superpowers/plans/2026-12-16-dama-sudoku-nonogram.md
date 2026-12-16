# Dáma, Sudoku, Nonogram Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Dáma (8×8 Hungarian/Russian + 10×10 International), Sudoku and Nonogram to the arcade as standalone repos mirrored into the portal (v3.3.0, eighteen games), each with everything the v3.2.0 games have.

**Architecture:** Each game is a new sibling repo scaffolded from Minesweeper-Game (the newest v3.2.0 game: rules dialog, finish early, touch, full screen, three READMEs), with the vendored kit. Pure rule engines in `src/logic/` with exhaustive unit tests, a React UI on top, an autopilot demo. No new kit features: only the registry, colours and icons grow.

**Tech Stack:** React 18.3, Vite 5.4, TypeScript 5.6, Vitest 2.1 + jsdom, ESLint 9, vite-node for scripts; kit APIs `useArcadeRun`, `useRunTimer`, `useRestoredSession`, `useSessionAutosave`, `StatPanel`, `GameOverlay`, `KeyHelp`, `SaveBadge`, `FinishButton`, `Rules`, `TouchPad`, `useIsTouch`, `useLongPress`, `useMessages`, `useLang`, `useDental`, `formatNumber`, `readJSON`/`writeJSON`, `DuelDifficulty`, dental icons (`Tooth`, `Molar`, `GoldCrown`, `DecayedTooth`, `Germ`, `Toothbrush`).

**Spec:** `docs/superpowers/specs/2026-12-16-dama-sudoku-nonogram-design.md`

## Global Constraints

- Commit only as `Zoltán Dul <zoltan.dul@gmail.com>`, never any AI attribution, Conventional Commits. Use the helper `/private/tmp/claude-501/s/892564623113/scratchpad/dated-commit.sh <repo-dir> "<YYYY-MM-DD HH:MM:SS>" "<msg>" <paths…>` (created in Task 1): it sets `GIT_AUTHOR_DATE` = `GIT_COMMITTER_DATE` = the given time `+0100`, refuses a date before 2026-12-16, and refuses a 7th commit on the same day in that repo.
- Dates from **2026-12-16**, **max 6 commits per day per repo**, times 09:00–19:00, work in series (Dáma → Sudoku → Nonogram → portal). Dates in the table below; if a task needs extra fix commits, they take the next free slot under the cap.
- Ids / repos / names: `dama` → `Checkers-Game` (en „Checkers”, hu „Dáma”, de „Dame”, tag `Strategy`); `sudoku` → `Sudoku-Game` (en „Sudoku”, hu „Szudoku”, de „Sudoku”, tag `Logic`); `nonogram` → `Nonogram-Game` (en „Nonogram”, hu „Nonogram”, de „Nonogramm”, tag `Logic`).
- Score caps: `dama` **1500**, `sudoku` **4000**, `nonogram` **3000**.
- en/hu/de via `useMessages` with a typed `Messages<K>`; numbers via `formatNumber(n, lang)`. Dental via `useDental()`.
- Never colour alone: every state shown by colour also has a shape, pattern, icon, outline or text (Zoltán is colour-blind).
- Kit edited only in `packages/kit/src`, then `npm run sync:kit`. `npm run check` green in every touched repo before each commit.
- Rules/scoring are pure functions with tests; saves only through `useSessionAutosave`/`useRestoredSession` (exception: Nonogram's solved-pictures record via kit `readJSON`/`writeJSON` under `arcade.nonogram.solved`); hotkeys start with `shouldIgnoreKey`.
- Every game ships the standard test files like Minesweeper: `<Name>Game.test.tsx`, `dental.test.tsx`, `finish.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, `touch.test.tsx`.
- Every game: Rules dialog (`src/rules.tsx` with a diagram), Finish early (ranks the shown score, even 0), touch controls, full screen, `README.md`/`README.hu.md`/`README.de.md`, `CHANGELOG.md`, community files from `scripts/repo-docs.mjs`, CLAUDE.md with the commit rules, CI workflow.
- New GitHub repos: `gh repo create ZoliQua/<Repo> --public` with description and topics like the existing games; push only after the repo's last task is reviewed. No upload to the cPanel host.

## Review Focus

- Dáma 8×8: a man that reaches the last row in the middle of a capture and can capture further *as a king* must be offered that continuation (and only crowned once) — test in Task 3.
- Dáma 10×10: a king's capture sequence must not jump the same enemy piece twice, and captured pieces stay on the board as blockers until the sequence ends — test in Task 3.
- Sudoku: entering a digit, then undo, then a pencil note in the same cell restores exactly the earlier notes, and auto-removed notes in the row/column/box come back on undo — test in Task 7.
- Nonogram: dragging across cells that are already filled with the opposite tool (fill over crosses) uses the first cell's action for the whole stroke and is one undo step — test in Task 10.
- Resume after reload: Dáma mid-capture-sequence-free position with the AI to move (AI moves after resume, not twice); Sudoku with notes; Nonogram with the timer continuing from the saved seconds — tests in Tasks 5, 7, 10.

## Dates

| Task | Repo: date / times |
|---|---|
| 0 this plan | AGC 12-16 10:15 |
| 1 kit registry, colours, scripts, commit helper | AGC 12-16 10:30; 15 games 12-16 10:45 (`chore(kit): sync vendored kit`) |
| 2 Dáma scaffold + board model | Checkers 12-16 11:30 |
| 3 Dáma rules engine (both variants) | Checkers 12-16 14:00, 16:40 |
| 4 Dáma AI | Checkers 12-16 18:20 |
| 5 Dáma scoring, saves, UI | Checkers 12-17 09:40, 12:10 |
| 6 Dáma dental, i18n, rules, demo, docs | Checkers 12-17 15:30 |
| 7 Sudoku scaffold, solver, generator, grader, bank | Sudoku 12-17 16:20, 18:30 |
| 8 Sudoku UI, notes, scoring, saves | Sudoku 12-18 09:30, 11:50 |
| 9 Sudoku dental, i18n, rules, demo, docs | Sudoku 12-18 14:40 |
| 10 Nonogram scaffold, solver, pictures | Nonogram 12-18 15:30, 18:10 |
| 11 Nonogram UI, scoring, saves | Nonogram 12-19 09:30, 12:00 |
| 12 Nonogram dental, i18n, rules, demo, docs | Nonogram 12-19 14:30 |
| 13 Portal v3.3.0, family docs, deploy zip, thumbnails | 15 games 12-19 16:00; new games 12-19 16:10; AGC 12-19 16:30, 18:00 |

---

### Task 1: Register the three games; commit helper

**Files (Arcade-Game-Center):**
- Modify: `packages/kit/src/types.ts` (add `'dama' | 'sudoku' | 'nonogram'` to `ArcadeGameId`), `packages/kit/src/registry.ts` (name, `names.hu`/`names.de`, repo URL, tag, taglines en/hu/de, `colorVar`), `packages/kit/src/arcade.css` (`--game-dama: #c08a5a` / light `#8a5a30`; `--game-sudoku: #6f8fe0` / `#3d5bb0`; `--game-nonogram: #8fae4a` / `#5a7a20`)
- Modify: `scripts/repo-docs.mjs` `REPOS` and `scripts/sync-games.mjs` `GAMES` (three entries each)
- Create: `/private/tmp/claude-501/s/892564623113/scratchpad/dated-commit.sh` (rules in Global Constraints)

- [ ] **Step 1:** Add a failing case to the kit registry test: `GAMES.map(g => g.id)` contains the three ids; each has a non-empty tagline in en/hu/de and `colorVar` defined in `arcade.css`.
- [ ] **Step 2:** `npx vitest run packages/kit` → FAIL. **Step 3:** implement. **Step 4:** → PASS.
- [ ] **Step 5:** `npm run sync:kit`; `npm run check` in all 15 game repos → PASS. AGC typecheck may fail only on portal maps (`games.ts`, `GAME_ICONS`) that need the new ids; they land in Task 13. Do not push AGC before Task 13.
- [ ] **Step 6:** Test the helper: a dry run with `2026-12-15` is refused; a 7th same-day commit in a throwaway repo is refused.
- [ ] **Step 7: Commit** AGC 12-16 10:30 `feat(kit): register Dáma, Sudoku and Nonogram`; each game 12-16 10:45 `chore(kit): sync vendored kit`.

### Task 2: Dáma scaffold and board model

**Files:** new repo `/Users/Zoli/Code/Games/Arcade-Games/Checkers-Game/`, scaffolded from Minesweeper-Game (configs, CI, `src/test/setup.ts`, vendored kit, `src/App.tsx` with `<ArcadeShell gameId="dama">`, `src/index.ts`, community files via `node ../Arcade-Game-Center/scripts/repo-docs.mjs dama`, CLAUDE.md, `passWithNoTests`, package name `checkers-game`, version `0.1.0`). Create `src/logic/types.ts`, `src/logic/board.ts` + `board.test.ts`.

**Interfaces — Produces:**
- `type Variant = 'hu8' | 'intl10'`; `type Side = 'white' | 'black'`; `type Piece = { side: Side; king: boolean }`
- `type Board = { variant: Variant; size: 8 | 10; squares: (Piece | null)[] }` — `squares` has one entry per **dark** square (32 / 50), numbered row by row from black's side as in standard notation (square 1 = top-left dark square).
- `initialBoard(variant): Board` — 12 / 20 men each, white on the bottom rows; white moves first.
- `toRC(size, sq): { r: number; c: number }`, `fromRC(size, r, c): number | null` (null on light/out-of-board squares), `diagonals(size, sq): number[][]` — the four rays from `sq`, nearest square first.

- [ ] **Step 1: Failing tests:** 8×8 has 32 squares, 12 + 12 men, 8 empty; 10×10 has 50, 20 + 20, 10 empty; `fromRC(8,0,1) === 0` and `toRC` round-trips for all squares; a corner square has 1 non-empty ray, a centre square has 4; rays never leave the board.
- [ ] **Step 2–4:** RED → implement → GREEN; `npm run check` PASS.
- [ ] **Step 5: Commit** 12-16 11:30 `chore: scaffold Dáma with the arcade kit`.

### Task 3: Dáma rules engine (both variants)

**Files:** `src/logic/moves.ts`, `src/logic/game.ts`, `src/logic/draw.ts`, `src/test/positions.ts` (helper `position(variant, { white: [...], black: [...], whiteKings: [...], blackKings: [...] }, toMove)`), tests `moves.test.ts`, `game.test.ts`, `draw.test.ts`.

**Interfaces — Produces:**
- `type Move = { from: number; path: number[]; captures: number[]; promotes: boolean }` (`path` = every landing square in order; `captures` in jump order)
- `legalMoves(board, side): Move[]` — rules per spec:
  - `hu8`: men move diagonally forward one square, capture forward and backward; kings fly and capture at a distance (landing on any empty square beyond); captures mandatory, any capturing sequence may be chosen (no maximum rule) but a sequence must be continued to its end; a man reaching the last row mid-capture is crowned and continues capturing as a king.
  - `intl10`: as above for movement, plus the **maximum-capture rule** (only sequences with the most captured pieces are legal; kings and men count the same); a man passing the last row mid-capture is not crowned (only if it *ends* there).
  - Both: a piece may not be jumped twice in one sequence; captured pieces are removed after the sequence (they block in between).
- `type GameState = { board: Board; toMove: Side; history: string[]; quietKingMoves: number; result: null | { winner: Side | null; reason: 'noMoves' | 'repetition' | 'kingMoves' | 'agreed' | 'resigned' } }`
- `newGame(variant): GameState`, `applyMove(state, move): GameState`, `positionKey(board, toMove): string`
- Draws (`draw.ts`): threefold repetition of `positionKey`; `quietKingMoves` ≥ 30 half-moves (15 each) on `hu8`, ≥ 50 (25 each) on `intl10` — counts only king moves without capture, reset by any man move or capture. A side with no legal moves loses.

- [ ] **Step 1: Failing tests** (each from a `position(...)`):
  - men cannot move backward but can capture backward (both variants);
  - capture is mandatory: when any capture exists, no quiet move is legal;
  - `hu8` free choice: a 1-capture and a 2-capture sequence are both legal; `intl10` keeps only the 2-capture one;
  - flying king moves along a whole empty diagonal and captures a distant piece, landing on any empty square beyond it;
  - **Review Focus:** `hu8` man reaches the last row on the 1st jump and continues as a king along the diagonal to take a second piece; `promotes === true`, crowned once;
  - `intl10` man passes through the last row mid-sequence and ends elsewhere: `promotes === false`;
  - **Review Focus:** `intl10` king in a loop position: no sequence jumps the same piece twice; a captured-but-not-yet-removed piece blocks a later jump;
  - `applyMove` removes all `captures` and toggles `toMove`;
  - no legal moves → `result.winner` is the other side, reason `noMoves`;
  - threefold repetition → draw; 15/25 quiet king moves each → draw; a man move resets the counter.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-16 14:00 `feat(engine): moves and captures for both rule sets`; 16:40 `feat(engine): game state, promotion and draws`.

### Task 4: Dáma AI

**Files:** `src/logic/ai.ts`, `src/logic/evaluate.ts`, `scripts/sim-strength.ts` (`npm run sim:strength`), tests `ai.test.ts`.

**Interfaces — Produces:**
- `chooseMove(state: GameState, difficulty: DuelDifficulty, rng: () => number, budgetMs = 400): Move` — easy: depth 2 with 30 % random legal move; medium: iterative deepening to depth 4; hard: iterative deepening up to depth 8 (`hu8`) / 6 (`intl10`) within `budgetMs`; α-β with quiescence on capture sequences; move ordering captures first.
- `evaluate(board, side): number` — material (man 100, king 300), advancement, centre control, back-row guard.
- `acceptsDraw(state, side): boolean` — true when `evaluate` for the AI side is ≤ −50.

- [ ] **Step 1: Failing tests:** always returns a move from `legalMoves`; takes a free piece when one is offered (depth ≥ 2); avoids a move that loses a piece next turn at medium/hard; respects `budgetMs` (hard on the initial `intl10` board returns in < 1 s in jsdom); same `rng` seed → same move.
- [ ] **Step 2–4:** RED → GREEN → check. `npm run sim:strength`: hard vs easy wins ≥ 80 % over 40 games per variant; medium vs easy ≥ 60 %. Record the numbers in the commit body.
- [ ] **Step 5: Commit** 12-16 18:20 `feat(ai): α-β search at three levels`.

### Task 5: Dáma scoring, saves and UI

**Files:** `src/logic/scoring.ts`, `src/logic/session.ts`, `src/DamaGame.tsx`, `src/DamaGame.module.css`, `src/components/Board.tsx`, `src/components/PieceView.tsx`, `src/components/Setup.tsx` (variant + opponent), `src/hooks/useAITurn.ts`, tests `scoring.test.ts`, `session.test.ts`, `DamaGame.test.tsx`, `finish.test.tsx`, `touch.test.tsx`.

**Interfaces — Produces:**
- One run = one game. `damaScore({ outcome, difficulty: DuelDifficulty | null, variant, piecesLeft, startPieces }): number` — win: `round(DUEL_BASE_POINTS[d] × (1 + piecesLeft / startPieces) × (variant === 'intl10' ? 1.5 : 1))`; draw: `round(base / 4)` (same variant factor); loss, resign, two-player: 0. `MAX_SCORE = 1500`.
- Session schema `{ v: 1, variant, opponent: 'pvp' | DuelDifficulty, state: GameState, seconds }`.
- UI: setup picks rule set (8×8 Hungarian / 10×10 International) and opponent (two players, easy, medium, hard). Tap/click a piece → its legal targets get a dot marker; tap a target; multi-jump sequences with several landing choices are chosen square by square; drag also works. Pieces that must capture carry an outline **and** a small "!" badge. White pieces solid, black with a ring pattern; kings with a crown glyph. Last move shown by corner brackets. Offer-draw button vs AI (uses `acceptsDraw`); undo only vs easy. Keyboard: arrows move focus, Space/Enter select. 10×10 cell ≥ 34 px on a 375 px wide screen.
- Finish early = resign: ends the run with `outcome: 'finished'` and score 0.

- [ ] **Step 1: Failing tests:** score table: hard win `intl10` with all 20 pieces left = 1500, medium win `hu8` with 6 of 12 = 375, easy draw `hu8` = 25, pvp win = 0; session round-trip; UI: start vs easy → select a piece shows its targets → move → AI answers; a forced capture blocks other pieces (click shows the reason text); finish early calls `onGameOver(0, { finished: true })`; **Review Focus:** saved game with the AI to move resumes and the AI moves exactly once; touch: tap-tap moves work with `useIsTouch` mocked true.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-17 09:40 `feat: scoring and saves`; 12:10 `feat(ui): board, setup, moves and AI turns`.

### Task 6: Dáma dental, languages, rules, demo, docs

**Files:** `src/i18n.ts`, `src/rules.tsx` (diagram: a man capturing backward and a flying king; text for both rule sets), `src/demo/DamaDemo.tsx` (AI vs AI on `hu8`, medium, alternating variant between rounds, 600 ms per move, freezes when `active` is false, no storage), `README.md`, `README.hu.md`, `README.de.md`, `CHANGELOG.md` (1.0.0 — 2026-12-17), version 1.0.0; tests `dental.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, `src/demo/DamaDemo.test.tsx`.

- Dental: white men = `Tooth`, black men = `DecayedTooth`, kings get `GoldCrown`; board in the clinic palette. Pieces stay told apart by shape in both skins.
- [ ] **Step 1: Failing tests:** dental on → `data-testid="dama-piece-tooth"` rendered for white; switching language mid-game keeps the position; rules dialog lists both rule sets in hu/de/en; demo makes moves under fake timers and writes nothing to `localStorage`.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-17 15:30 `feat: dental mode, languages, rules, demo and docs (v1.0.0)`.

### Task 7: Sudoku scaffold, solver, generator, grader, bank

**Files:** new repo `Sudoku-Game` (scaffold as Task 2, `gameId="sudoku"`); `src/logic/grid.ts`, `solver.ts`, `techniques.ts`, `grader.ts`, `generator.ts`, `rng.ts`, `src/logic/bank/hard.json`, `src/logic/bank/expert.json`, `scripts/gen-bank.ts` (`npm run gen:bank`); tests for each.

**Interfaces — Produces:**
- `type Grid = number[]` (81 cells, 0 = empty); `type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'`
- `countSolutions(grid, limit = 2): number`; `solve(grid): Grid | null`
- `grade(puzzle): Difficulty | null` — the hardest technique a human solver needs: easy = naked + hidden singles; medium = + naked/hidden pairs, pointing pairs, box-line reduction; hard = + naked/hidden triples, X-wing; expert = needs more (swordfish, chains or trial). `null` when not uniquely solvable.
- `generate(seed, difficulty): { puzzle: Grid; solution: Grid }` — easy/medium live (random full grid, symmetric removal while unique, until `grade` matches; ≤ 300 ms in jsdom); hard/expert pick from the bank by `seed`.
- `gen:bank` writes 200 puzzles each for hard and expert, every one checked unique and graded.

- [ ] **Step 1: Failing tests:** `solve` solves a known puzzle; `countSolutions` returns 2 on a grid with two solutions; each technique has a fixture where it is the only progress; `generate` for easy/medium over 20 seeds: unique, graded as asked, givens 36–46 (easy) / 30–35 (medium); every bank puzzle unique and graded as its file says; same seed → same puzzle.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-17 16:20 `chore: scaffold Sudoku; solver and techniques`; 18:30 `feat(engine): generator, grader and puzzle bank`.

### Task 8: Sudoku UI, notes, scoring and saves

**Files:** `src/logic/play.ts` (state + reducer), `src/logic/scoring.ts`, `src/logic/session.ts`, `src/SudokuGame.tsx`, `src/SudokuGame.module.css`, `src/components/Grid.tsx`, `src/components/NumberPad.tsx`, `src/components/Setup.tsx`; tests `play.test.ts`, `scoring.test.ts`, `SudokuGame.test.tsx`, `finish.test.tsx`, `touch.test.tsx`.

**Interfaces — Produces:**
- `type PlayState = { puzzle: Grid; solution: Grid; values: Grid; notes: number[] /* 9-bit mask per cell */; difficulty; mistakeCheck: boolean; mistakes: number; hints: number; history: PlayState[] /* capped 200 */ ; solved: boolean }`
- Actions: `enter(cell, digit)`, `toggleNote(cell, digit)`, `erase(cell)`, `undo()`, `hint()` (fills the selected — or first empty — cell with the solution), `setMistakeCheck(on)`. Entering a digit auto-removes that digit from notes in its row, column and box; undo restores them.
- `sudokuScore({ difficulty, seconds, mistakes, hints }) = max(0, round(base × clamp(par / max(seconds,1), 0.25, 1)) − 100 × mistakes − 150 × hints)`; base easy 500 / medium 1000 / hard 2000 / expert 4000; par 8 / 15 / 25 / 40 minutes. `MAX_SCORE = 4000`. Mistakes count only while mistake check is on. Finish early: 0 unless solved.
- Session schema `{ v: 1, play: PlayState without history, seconds }`.
- UI: select cell by click/tap/arrows; digits 1–9 via keys or pad; N toggles note mode; Backspace erases; Z / Ctrl+Z undo; H hint. Highlights: selected row/column/box by light shading **and** a thicker outline on the selected cell; same digits get an underline bar; wrong digits (check on) get a strike-through and a ⚠ icon. Given digits bold, entered digits regular weight.

- [ ] **Step 1: Failing tests:** score table: expert solved in 40 min, no mistakes = 4000; easy in 16 min = 250; 3 mistakes + 1 hint subtracts 450; never below 0; **Review Focus:** enter → undo → note in the same cell gives back exactly the prior notes, and auto-removed notes in row/column/box return on undo; hint fills the right digit and counts; solving sets `solved` and the game calls `onGameOver(score)`; finish early unsolved → `onGameOver(0, { finished: true })`; **Review Focus:** resume restores values and notes; touch pad enters digits.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-18 09:30 `feat: play state, notes, scoring and saves`; 11:50 `feat(ui): grid, number pad and setup`.

### Task 9: Sudoku dental, languages, rules, demo, docs

**Files:** `src/i18n.ts`, `src/rules.tsx` (diagram: a row, column and box with one missing digit), `src/demo/SudokuDemo.tsx` (solves an easy puzzle by techniques, one placement per 500 ms, shows notes briefly), READMEs ×3, `CHANGELOG.md` (1.0.0 — 2026-12-18), version 1.0.0; tests `dental.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, demo test.

- Dental: `Molar` motif in the box borders and background, clinic palette; digits stay plain numbers.
- [ ] **Step 1: Failing tests:** dental adds `data-dental="on"` to the grid and keeps digits as text; language switch keeps the puzzle; rules in three languages; demo places digits under fake timers, no storage writes.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-18 14:40 `feat: dental mode, languages, rules, demo and docs (v1.0.0)`.

### Task 10: Nonogram scaffold, solver and pictures

**Files:** new repo `Nonogram-Game` (scaffold as Task 2, `gameId="nonogram"`); `src/logic/clues.ts`, `src/logic/lineSolver.ts`, `src/pictures/types.ts`, `src/pictures/normal.ts`, `src/pictures/dental.ts`; tests `clues.test.ts`, `lineSolver.test.ts`, `pictures.test.ts`.

**Interfaces — Produces:**
- `type Size = 10 | 15 | 20`; `type Picture = { id: string; size: Size; names: { en: string; hu: string; de: string }; rows: string[] /* '#' filled, '.' empty */ }`
- `NORMAL_PICTURES: Picture[]`, `DENTAL_PICTURES: Picture[]` — ≥ 12 per size in each (dental: tooth, molar, toothbrush, mirror, dental chair, floss, implant, crown, braces, syringe, smile, paste tube, …).
- `cluesOf(rows: string[]): { rows: number[][]; cols: number[][] }` (empty line → `[0]`)
- `lineSolve(clues, size): (0 | 1)[][] | null` — iterative line solving (per-line overlap of all placements); returns the grid only if every cell is decided.

- [ ] **Step 1: Failing tests:** clues of a known 5×5; a line with clue `[0]` is all empty; `lineSolve` solves a known puzzle and returns null for an ambiguous one; **every picture** in both sets: size matches `rows`, ids unique, names in three languages, `lineSolve(cluesOf(rows))` reproduces `rows` exactly (unique and line-solvable); ≥ 12 per size per set.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-18 15:30 `chore: scaffold Nonogram; clues and line solver`; 18:10 `feat: normal and dental picture sets`.

### Task 11: Nonogram UI, scoring and saves

**Files:** `src/logic/play.ts`, `src/logic/scoring.ts`, `src/logic/session.ts`, `src/logic/solved.ts`, `src/NonogramGame.tsx`, `src/NonogramGame.module.css`, `src/components/Board.tsx`, `src/components/Clues.tsx`, `src/components/Picker.tsx`; tests for each + `NonogramGame.test.tsx`, `finish.test.tsx`, `touch.test.tsx`.

**Interfaces — Produces:**
- One run = one picture. `type Mark = 0 | 1 | 2` (empty, filled, cross); `type PlayState = { pictureId; marks: Mark[]; mistakeCheck: boolean; mistakes: number; hints: number; history: Mark[][] /* capped 200 */; solved: boolean }`
- Actions: `stroke(cells: number[], tool: 'fill' | 'cross')` — the first cell decides set vs clear for the whole stroke, one undo step; `undo()`, `hint()` (reveals one wrong/undecided cell), `setMistakeCheck(on)`. Solved when the filled set equals the picture (crosses ignored).
- `nonogramScore({ size, seconds, mistakes, hints }) = max(0, round(base × clamp(par / max(seconds,1), 0.25, 1)) − 50 × mistakes − 100 × hints)`; base 10: 600, 15: 1500, 20: 3000; par 3 / 8 / 15 minutes. `MAX_SCORE = 3000`. Mistakes count only with check on. Finish early: 0 unless solved.
- `solved.ts`: `readSolved(): Record<string, number>` / `markSolved(id, score)` keeping the best, key `arcade.nonogram.solved`.
- Session schema `{ v: 1, play: PlayState without history, seconds }`; switching to another picture with progress asks first.
- UI: picker by size with ✓ and best score on solved pictures, skin chosen by dental mode; board with clues; filled = solid square, cross = ✕; satisfied clue numbers greyed **and** struck through; tool toggle (fill / cross), right-click and long-press (kit `useLongPress`) cross; drag paints; keyboard: arrows, Space fill, X cross. On solve: the picture's name and a reveal.

- [ ] **Step 1: Failing tests:** score table: 20×20 in 15 min clean = 3000; 10×10 in 6 min = 300; penalties; floor 0; **Review Focus:** a drag over mixed cells applies the first cell's action to all and one undo reverts the whole stroke; solving calls `onGameOver(score)` and `markSolved`; picker shows ✓ for solved; finish early unsolved → `onGameOver(0, { finished: true })`; **Review Focus:** resume restores marks and the timer continues from the saved seconds; touch long-press crosses.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-19 09:30 `feat: play state, scoring, saves and solved record`; 12:00 `feat(ui): board, clues, picker and tools`.

### Task 12: Nonogram dental, languages, rules, demo, docs

**Files:** `src/i18n.ts`, `src/rules.tsx` (diagram: a 5-cell line with clue `3` and its forced middle cell), `src/demo/NonogramDemo.tsx` (line solver filling a 10×10 picture, one line per 400 ms), READMEs ×3, `CHANGELOG.md` (1.0.0 — 2026-12-19), version 1.0.0; tests `dental.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, demo test.

- Dental: picker switches to `DENTAL_PICTURES`, clinic palette; an in-progress picture of the other set stays resumable.
- [ ] **Step 1: Failing tests:** dental on shows only dental pictures in the picker; picture names follow the language; rules in three languages; demo fills lines under fake timers, no storage writes.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-19 14:30 `feat: dental mode, languages, rules, demo and docs (v1.0.0)`.

### Task 13: Portal v3.3.0, family docs, deploy zip, thumbnails

- AGC: `npm run sync:pull -- dama`, `-- sudoku`, `-- nonogram`; `node scripts/write-app-manifests.mjs`; `apps/portal/package.json` deps `@arcade/dama|sudoku|nonogram`; `npm install`; `apps/portal/src/games.ts`; `packages/ui/src/Icons.tsx` `IconDama` (crowned piece), `IconSudoku` (3×3 grid with a digit), `IconNonogram` (grid with clue numbers) + `GAME_ICONS`; `arcade-api/_config.example.php` caps (`dama` 1500, `sudoku` 4000, `nonogram` 3000, with comments like the others); landing headline "Eighteen classics, one home." (hu/de equivalents); version **3.3.0**, `APP_VERSION '3.3'`; README ×3, CLAUDE.md game list, CHANGELOG, DEPLOY.md; `scripts/mobile-smoke.mjs` covers the new ids.
- The 15 older game repos: README family table rows for the three new games, "one of the eighteen games", CHANGELOG patch release, version patch bump. The three new repos get the full family table too.
- Thumbnails: `/Users/Zoli/Sites/Personal-DulZoltan/site/public/assets/arcade/dama.jpg|sudoku.jpg|nonogram.jpg`, shot from the portal demos in dental mode with headless chromium at the same size/quality as `connect4.jpg`; three more cards on the site's Arcade page (hu/en/de), "tizennyolc" wording. That repo uses normal (today's) dates.
- Deploy zip in `arcade-deploy/` like v3.2.0 (portal build + `_config` notes).
- [ ] `npm run check` in all 19 repos → PASS; `CHROMIUM_PATH=… node scripts/mobile-smoke.mjs` → all 18 games PASS; browser look at the portal (18 cards, the three demos animate, each new game plays, hu/de, dental).
- [ ] **Commit** 15 games 12-19 16:00 `docs: list all eighteen arcade games; release vX.Y.Z`; 3 new games 12-19 16:10 `docs: family table`; AGC 12-19 16:30 `feat: integrate Dáma, Sudoku and Nonogram (v3.3.0)`, 18:00 `docs: eighteen games, deploy notes`.
- [ ] `gh repo create` for the three new repos, push all 19 repos, CI green.
- [ ] Hand to Zoltán: the deploy zip path, the thumbnails, the three `max_score` lines for the live `_config.php`.
