# Reversi, Mahjong solitaire, Word guess Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Reversi, Mahjong solitaire and Word guess to the arcade as standalone repos mirrored into the portal (v3.4.0, twenty-one games), each with everything the v3.3.2 games have.

**Architecture:** Each game is a new sibling repo scaffolded from Checkers-Game (the newest game: rules dialog, finish early, touch, full screen, overlay Space/Enter regression tests, three READMEs), with the vendored kit. Pure engines in `src/logic/` with exhaustive unit tests, a React UI on top, an autopilot demo. No new kit features: only the registry, colours, tags and icons grow.

**Tech Stack:** React 18.3, Vite 5.4, TypeScript 5.6, Vitest 2.1 + jsdom, ESLint 9, vite-node for scripts; kit APIs `useArcadeRun`, `useRunTimer`, `useRestoredSession`, `useSessionAutosave`, `StatPanel`, `GameOverlay`, `KeyHelp`, `SaveBadge`, `FinishButton`, `Rules`, `TouchPad`, `useIsTouch`, `useMessages`, `useLang`, `useDental`, `formatNumber`, `readJSON`/`writeJSON`, `DuelDifficulty`, `DUEL_BASE_POINTS` (easy 100 / medium 250 / hard 500), dental icons.

**Spec:** `docs/superpowers/specs/2026-12-23-reversi-mahjong-wordguess-design.md`

## Global Constraints

- Commit only as `Zoltán Dul <zoltan.dul@gmail.com>`, never any AI attribution, Conventional Commits. Use the helper `/private/tmp/claude-501/s/892564623113/scratchpad/dated-commit.sh <repo-dir> "<YYYY-MM-DD HH:MM:SS>" "<msg>" <paths…>`: it sets author = committer date = the given time `+0100`, refuses a date before 2026-12-16 and a 7th commit on the same day in that repo. (If the scratchpad was cleared, Task 1 recreates it with exactly that behaviour.)
- Dates from **2026-12-23**, **max 6 commits per day per repo**, monotonic per repo, times 09:00–19:00, work in series (Reversi → Mahjong → Word guess → portal). Dates in the table below; extra fix commits take the next free slot under the cap.
- Ids / repos / names / tags: `reversi` → `Reversi-Game` (en „Reversi”, hu „Reversi”, de „Reversi”, tag `Strategy`); `mahjong` → `Mahjong-Solitaire-Game` (en „Mahjong Solitaire”, hu „Mahjong pasziánsz”, de „Mahjong-Solitär”, tag `Puzzle`); `wordguess` → `Word-Guess-Game` (en „Word Guess”, hu „Szókitaláló”, de „Worträtsel”, tag `Word` — a new tag, portal label hu „Szójáték”, de „Wortspiel”).
- Score caps: `reversi` **1500**, `mahjong` **3000**, `wordguess` **5000**.
- en/hu/de via `useMessages` with a typed `Messages<K>`; numbers via `formatNumber(n, lang)`. Dental via `useDental()`.
- Never colour alone: every state shown by colour also has a shape, pattern, icon, outline or text (Zoltán is colour-blind).
- No name, art or layout signature of a commercial game (no "Wordle", "Othello", no traditional Chinese tile characters).
- Kit edited only in `packages/kit/src`, then `npm run sync:kit`. `npm run check` green in every touched repo before each commit.
- Rules/scoring are pure functions with tests; saves only through `useSessionAutosave`/`useRestoredSession` (exception: Mahjong best-per-layout record via kit `readJSON`/`writeJSON` under `arcade.mahjong.best`); hotkeys start with `shouldIgnoreKey`.
- Every game ships the standard test files like Checkers: `<Name>Game.test.tsx`, `dental.test.tsx`, `finish.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, `touch.test.tsx`, `regressions.test.tsx` (overlay cards take Space/Enter from board controls and from click-focused setup controls; keyboard-focused setup buttons keep their key — copy the Checkers `keyStaysOnControl` pattern).
- Every game: Rules dialog (`src/rules.tsx` with a diagram), Finish early (ranks the shown score, even 0), touch controls, full screen, `README.md`/`README.hu.md`/`README.de.md`, `CHANGELOG.md`, community files from `scripts/repo-docs.mjs`, CLAUDE.md with the commit rules, CI workflow; the board fits 375 px wide without horizontal scroll.
- Third-party word data: only licences that allow shipping in an MIT repo (public domain, CC0, MIT/BSD-style, MPL-1.1/2.0, LGPL — **not** GPL-only, not CC BY-SA); kept in its own file with its notice; named in the READMEs. Downloads go in a fresh directory under the scratchpad and are read as data, never executed.
- New GitHub repos: `gh repo create ZoliQua/<Repo> --public` with description and topics like the existing games; push only in Task 13. No upload to the cPanel host.

## Review Focus

- Reversi: a side with no legal move passes and play continues; when neither side can move (also before the board is full) the game ends at once; a human pass hands the turn to the AI and the AI moves exactly once — tests in Tasks 2 and 4.
- Mahjong: Shuffle when stuck must leave a solvable position even when the only remaining pair is stacked one on the other; the deal is solvable for every seed of every layout — tests in Task 6.
- Word guess: repeated letters — the answer has one `a`, the guess two: exactly one is marked (right place first, then left to right); Hungarian `sz` is one letter and never matches a guessed `s` — tests in Task 9.
- Word guess Hungarian input: `c` then `s` becomes `cs`, `d` `z` `s` becomes `dzs`, Backspace removes the whole unit, a sixth unit is ignored, `ő`/`ű` from the OS keyboard are accepted — tests in Task 11.
- Resume after reload: Reversi with the AI to move (moves once); Mahjong with a selection pending (restored without selection) and the timer continuing; Word guess mid-round after the UI language changed while away (asks; "keep" finishes the round in its saved language) — tests in Tasks 4, 7, 11.

## Dates

| Task | Repo: date / times |
|---|---|
| 0 this plan | AGC 12-23 08:30 |
| 1 kit registry, colours, tag | AGC 12-23 09:00; 18 games 12-23 09:15 (`chore(kit): sync vendored kit`) |
| 2 Reversi scaffold + rules engine | Reversi 12-23 10:30, 12:40 |
| 3 Reversi AI | Reversi 12-23 15:00 |
| 4 Reversi scoring, saves, UI | Reversi 12-23 17:00, 18:40 |
| 5 Reversi dental, i18n, rules, demo, docs | Reversi 12-24 09:30 |
| 6 Mahjong scaffold, tiles, layouts, dealer | Mahjong 12-24 10:30, 13:00 |
| 7 Mahjong play, scoring, saves, UI | Mahjong 12-24 15:30, 18:00 |
| 8 Mahjong dental, i18n, rules, demo, docs | Mahjong 12-25 09:30 |
| 9 Word guess scaffold, letters, marking | Wordguess 12-25 11:00, 13:00 |
| 10 Word lists | Wordguess 12-25 15:30, 18:00 |
| 11 Word guess play, scoring, saves, UI | Wordguess 12-26 09:30, 12:00 |
| 12 Word guess dental, i18n, rules, demo, docs | Wordguess 12-26 14:30 |
| 13 Portal v3.4.0, family docs, deploy zip, thumbnails, push | 18 games 12-26 16:00; 3 new games 12-26 16:10; AGC 12-26 16:30, 18:00 |

---

### Task 1: Register the three games

**Files (Arcade-Game-Center):**
- Modify: `packages/kit/src/types.ts` (add `'reversi' | 'mahjong' | 'wordguess'` to `ArcadeGameId`), `packages/kit/src/registry.ts` (entries per Global Constraints, repo URLs `https://github.com/ZoliQua/<Repo>`, taglines en/hu/de, `colorVar`), `packages/kit/src/arcade.css` (`--game-reversi: #3fae8a` / light `#1f7a5c`; `--game-mahjong: #d0a040` / `#8a6410`; `--game-wordguess: #c070c0` / `#8a3a8a`)
- Modify: `scripts/repo-docs.mjs` `REPOS` and `scripts/sync-games.mjs` `GAMES` (three entries each)

- [ ] **Step 1:** Failing case in the kit registry test: `GAMES.map(g => g.id)` contains the three ids; each has a non-empty tagline in en/hu/de; its `colorVar` is defined in `arcade.css` for both themes.
- [ ] **Step 2–4:** `npx vitest run packages/kit` → FAIL → implement → PASS.
- [ ] **Step 5:** `npm run sync:kit`; `npm run check` in each of the 18 game repos → PASS (fix any failure before committing). AGC typecheck may fail only on portal maps that need the new ids (`games.ts`, `GAME_ICONS`, tag labels); they land in Task 13. Do not push anything before Task 13.
- [ ] **Step 6:** Verify the helper exists and refuses `2026-12-15` and a 7th same-day commit (throwaway repo).
- [ ] **Step 7: Commit** AGC 12-23 09:00 `feat(kit): register Reversi, Mahjong solitaire and Word guess`; each game 12-23 09:15 `chore(kit): sync vendored kit`.

### Task 2: Reversi scaffold and rules engine

**Files:** new repo `/Users/Zoli/Code/Games/Arcade-Games/Reversi-Game/`, scaffolded from Checkers-Game (configs, CI, `src/test/setup.ts`, vendored kit, `src/App.tsx` with `<ArcadeShell gameId="reversi">`, `src/index.ts`, community files via `node ../Arcade-Game-Center/scripts/repo-docs.mjs reversi`, CLAUDE.md, `passWithNoTests`, package `reversi-game`, version `0.1.0`). Create `src/logic/board.ts`, `src/logic/game.ts` + tests.

**Interfaces — Produces:**
- `type Side = 'dark' | 'light'`; `type Cell = Side | null`; `type Board = Cell[]` (64, index `r * 8 + c`)
- `initialBoard(): Board` — d4/e5 light, d5/e4 dark (indices 27, 36 light; 28, 35 dark); dark moves first.
- `flipsFor(board, side, sq): number[]` (empty when the move is illegal); `legalMoves(board, side): number[]` (ascending)
- `type GameState = { board: Board; toMove: Side; lastMove: number | null; passed: Side | null; history: Board[]; result: null | { winner: Side | null; dark: number; light: number } }`
- `newGame(): GameState`; `play(state, sq): GameState` — places, flips, then gives the turn to the opponent if it has a move, otherwise sets `passed` to the opponent and keeps the turn; if neither can move, sets `result`. `counts(board): { dark: number; light: number }`.

- [ ] **Step 1: Failing tests:** opening has exactly 4 legal moves for dark (19, 26, 37, 44); a move flips in every direction at once (fixture with three directions); an illegal square throws; **Review Focus:** fixture where light has no move after dark plays → `passed === 'light'`, `toMove === 'dark'`; fixture where neither can move with empty squares left → `result` set, winner by count; full board equal count → draw (`winner: null`).
- [ ] **Step 2–4:** RED → GREEN → `npm run check`.
- [ ] **Step 5: Commit** 12-23 10:30 `chore: scaffold Reversi with the arcade kit`; 12:40 `feat(engine): moves, flips, passes and game end`.

### Task 3: Reversi AI

**Files:** `src/logic/ai.ts`, `src/logic/evaluate.ts`, `scripts/sim-strength.ts` (`npm run sim:strength`), `ai.test.ts`.

**Interfaces — Produces:**
- `chooseMove(state: GameState, difficulty: DuelDifficulty, rng: () => number, budgetMs = 400): number` — easy: depth 1 with 35 % random legal move; medium: iterative deepening to depth 4; hard: iterative deepening up to depth 8 within `budgetMs`, **exact endgame solve** when ≤ 12 empty squares; negamax α-β, move ordering corners first, X-squares last.
- `evaluate(board, side): number` — weighted squares (corner +100, X-square −50, C-square −20), mobility, corner occupancy, stable discs, disc parity only in the endgame.

- [ ] **Step 1: Failing tests:** always returns a member of `legalMoves`; takes a free corner; avoids an X-square next to an empty corner at medium/hard when another move exists; hard finds the winning endgame move in a 10-empty fixture; respects `budgetMs` (< 1 s in jsdom from the opening); same `rng` → same move.
- [ ] **Step 2–4:** RED → GREEN → check. `npm run sim:strength`: hard vs easy ≥ 85 % wins over 40 games, medium vs easy ≥ 65 %; numbers in the commit body.
- [ ] **Step 5: Commit** 12-23 15:00 `feat(ai): α-β search with endgame solver at three levels`.

### Task 4: Reversi scoring, saves and UI

**Files:** `src/logic/scoring.ts`, `src/logic/session.ts`, `src/ReversiGame.tsx`, `src/ReversiGame.module.css`, `src/components/Board.tsx`, `src/components/DiscView.tsx`, `src/components/Setup.tsx`, `src/hooks/useAITurn.ts`; tests `scoring.test.ts`, `session.test.ts`, `ReversiGame.test.tsx`, `finish.test.tsx`, `touch.test.tsx`, `regressions.test.tsx`.

**Interfaces — Produces:**
- One run = one game. `reversiScore({ outcome, difficulty: DuelDifficulty | null, mine, theirs }): number` — win: `round(DUEL_BASE_POINTS[d] × (1 + 2 × (mine − theirs) / 64))`; draw: `round(base / 4)`; loss, finish, two-player: 0. `MAX_SCORE = 1500`.
- Session `{ v: 1, opponent: 'pvp' | DuelDifficulty, human: Side, state: GameState (history capped 60), seconds }`, validated by shape on load (bad shape → fresh game).
- UI: setup picks opponent (two players, easy, medium, hard) and colour (dark moves first). Legal moves: a dot; last move: corner brackets; dark discs with a ring pattern, light solid; a pass shows a banner "<side> passes" for 1.5 s; flip animation 250 ms (none with reduced motion); counts in the stat panel with the pattern icon. Undo only vs easy (undoes the AI reply too). Keyboard: arrows move focus, Space/Enter play.
- Finish early = resign: `onGameOver(0, { finished: true })`.

- [ ] **Step 1: Failing tests:** score table: hard win 64–0 = 1500, medium win 40–24 = 375, easy draw = 25, pvp win = 0; session round-trip and rejection of a malformed save; UI: start vs easy → click a dot → AI answers; clicking an illegal square does nothing; **Review Focus:** saved game with the AI to move resumes and the AI moves exactly once; a human-pass fixture → AI moves once and the banner shows; finish early; touch tap plays; regressions: Space on the result card after clicking a square starts a new game.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-23 17:00 `feat: scoring and saves`; 18:40 `feat(ui): board, setup, passes and AI turns`.

### Task 5: Reversi dental, languages, rules, demo, docs

**Files:** `src/i18n.ts`, `src/rules.tsx` (diagram: one move flipping a row and a diagonal), `src/demo/ReversiDemo.tsx` (AI vs AI medium, 600 ms per move, freezes when `active` is false, no storage), READMEs ×3, `CHANGELOG.md` (1.0.0 — 2026-12-24), version 1.0.0; tests `dental.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, demo test.

- Dental: light = `Tooth`, dark = `DecayedTooth` (shapes differ in both skins), clinic palette.
- [ ] **Step 1: Failing tests:** dental renders `data-testid="reversi-disc-tooth"`; language switch keeps the position; rules in three languages; demo plays under fake timers without storage writes.
- [ ] **Step 2–4:** RED → GREEN → check. **Step 5: Commit** 12-24 09:30 `feat: dental mode, languages, rules, demo and docs (v1.0.0)`.

### Task 6: Mahjong scaffold, tiles, layouts and dealer

**Files:** new repo `Mahjong-Solitaire-Game` (scaffold as Task 2, `gameId="mahjong"`, package `mahjong-solitaire-game`); `src/logic/tiles.ts`, `src/logic/layouts.ts`, `src/logic/board.ts`, `src/logic/deal.ts`, `src/logic/rng.ts`; tests for each.

**Interfaces — Produces:**
- `type Suit = 'circles' | 'bars' | 'stars'`; `type Face = { kind: 'suit'; suit: Suit; rank: 1..9 } | { kind: 'wind'; dir: 'N' | 'E' | 'S' | 'W' } | { kind: 'dragon'; which: 'sun' | 'moon' | 'cloud' } | { kind: 'flower'; n: 1..4 } | { kind: 'season'; n: 1..4 }`; `faceId(face): string`; `FULL_SET: Face[]` (144); `matches(a, b): boolean` (flowers match flowers, seasons match seasons, else identical).
- `type Slot = { x: number; y: number; z: number }` in half-tile units (a tile spans x..x+1, y..y+1); `type Layout = { id: 'turtle' | 'pyramid' | 'fortress' | 'bridge' | 'cross'; slots: Slot[]; par: number /* seconds */ }`; `LAYOUTS: Layout[]` — turtle 144 (classic shape), pyramid 144, fortress ≥ 100, **bridge ≤ 72 and cross ≤ 72** (phone-friendly, at most 10 tiles wide).
- `type Tile = { id: number; slot: Slot; face: Face }`; `isFree(tiles, tile): boolean` — no tile above overlapping it (z+1, |dx| < 2, |dy| < 2) and not blocked on both left and right (same z, dx = ∓2, |dy| < 2).
- `deal(layout, seed): Tile[]` — reverse play: repeatedly take two slots that would be free in the remaining shape and give them a matching pair from a shuffled pair list; restart with the next sub-seed on a dead end. Smaller layouts use a random subset of the 72 pairs. `redeal(tiles, seed): Tile[]` — same on the remaining slots and faces (Shuffle).
- `findSolution(tiles): [number, number][] | null` — DFS with memo, used by tests and the "no more moves" hint path.

- [ ] **Step 1: Failing tests:** `FULL_SET` has 144 faces with 34 kinds × 4 + 8; every face has a unique (shape, label) pair (see Task 7 `faceLabel`/`faceShape` — here: unique `faceId`); every layout has an even slot count, no two overlapping slots on the same z, all ids listed; `isFree` fixtures (top, left-only, both sides blocked); **Review Focus:** `deal` for 200 seeds per layout → `findSolution` non-null and every face used in matching pairs; **Review Focus:** `redeal` of a two-tile stacked remainder (one on top of the other) is solvable; same seed → same deal.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-24 10:30 `chore: scaffold Mahjong solitaire; tiles and freeness`; 13:00 `feat(engine): five layouts and solvable deals`.

### Task 7: Mahjong play, scoring, saves and UI

**Files:** `src/logic/play.ts`, `src/logic/scoring.ts`, `src/logic/session.ts`, `src/logic/best.ts`, `src/MahjongGame.tsx`, `src/MahjongGame.module.css`, `src/components/TileView.tsx` (`faceShape(face)`, `faceLabel(face, lang)` + SVG art), `src/components/Board.tsx`, `src/components/Setup.tsx`; tests for each + `MahjongGame.test.tsx`, `finish.test.tsx`, `touch.test.tsx`, `regressions.test.tsx`.

**Interfaces — Produces:**
- `type PlayState = { layoutId; seed; tiles: Tile[]; removed: number[]; selected: number | null; pairs: number; hints: number; shuffles: number; history: number[][] /* removed per step, capped 200 */ }`; actions `select(id)` (second matching free tile removes the pair; a non-matching one moves the selection), `undo()`, `hint(): [number, number] | null`, `shuffle(seed)` (one shuffle clears the undo history), `movesLeft(state): number`, `cleared(state): boolean`.
- `mahjongScore({ tiles, pairs, seconds, par, hints, shuffles, cleared }) = min(3000, max(0, 10 × pairs + (cleared ? 5 × tiles + round(10 × tiles × clamp(par / max(seconds, 1), 0, 1)) : 0) − 30 × hints − 100 × shuffles))`; `MAX_SCORE = 3000`. Finish early keeps `10 × pairs − penalties`.
- `best.ts`: `readBest(): Record<LayoutId, number>` / `recordBest(id, score)` under `arcade.mahjong.best`.
- Session `{ v: 1, play: PlayState without history and selection, seconds }`.
- UI: tiles drawn with a 3-D edge offset per layer; selected tile lifted **and** outlined; "show free tiles" toggle outlines free tiles; no-moves banner offers Shuffle or End; the board scales to fit its column (bridge/cross readable at 375 px, turtle fits without scroll). Faces: each suit has its own pip shape **and** tint, rank printed as a numeral; winds print a localised compass letter (hu É/K/D/Ny, de N/O/S/W, en N/E/S/W); dragons/flowers/seasons own glyphs with a small label. Keyboard: arrows move focus over free tiles, Space/Enter select, H hint, Z undo, S shuffle.

- [ ] **Step 1: Failing tests:** score table: turtle cleared at par, no aids = 720 + 720 + 1440 = 2880; 20 pairs then finish = 200; penalties; ≤ 3000; selecting a blocked tile does nothing; two free matching tiles are removed; undo restores them; hint returns a valid free pair; `faceShape`+`faceLabel` unique over `FULL_SET` in each language; solving calls `onGameOver(score)` and `recordBest`; **Review Focus:** resume restores tiles without selection and the timer continues; finish early; touch tap selects; regressions: Space on the result card after clicking a tile.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-24 15:30 `feat: play state, scoring, saves and best record`; 18:00 `feat(ui): tiles, board, setup and aids`.

### Task 8: Mahjong dental, languages, rules, demo, docs

**Files:** `src/i18n.ts`, `src/rules.tsx` (diagram: one free and one blocked tile), `src/demo/MahjongDemo.tsx` (autopilot on `bridge`, one pair per 700 ms, redeals when cleared), READMEs ×3, `CHANGELOG.md` (1.0.0 — 2026-12-25), version 1.0.0; tests `dental.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, demo test.

- Dental: suit pips become tooth shapes (incisor, molar, canine) keeping numerals; winds/dragons/flowers/seasons become instruments (mirror, probe, brush, floss…) with labels; the (shape, label) uniqueness holds in dental too.
- [ ] **Step 1: Failing tests:** dental adds `data-dental="on"` and uniqueness holds for dental faces; language switch keeps the board; rules in three languages; demo removes pairs under fake timers without storage writes.
- [ ] **Step 2–4:** RED → GREEN → check. **Step 5: Commit** 12-25 09:30 `feat: dental mode, languages, rules, demo and docs (v1.0.0)`.

### Task 9: Word guess scaffold, letters and marking

**Files:** new repo `Word-Guess-Game` (scaffold as Task 2, `gameId="wordguess"`, package `word-guess-game`); `src/logic/letters.ts`, `src/logic/mark.ts`; tests.

**Interfaces — Produces:**
- `type WordLang = 'en' | 'hu' | 'de'`; `ALPHABET: Record<WordLang, string[]>` — en a–z; de a–z + `ä ö ü ß`; hu `a á b c cs d dz dzs e é f g gy h i í j k l ly m n ny o ó ö ő p q r s sz t ty u ú ü ű v w x y z zs`.
- `toLetters(word, lang): string[]` — lowercase, greedy longest match over the alphabet (hu: `dzs` > `dz`/`zs`…); doubled long digraphs `ccs ddz ggy lly nny ssz tty zzs` split into two units (e.g. `ssz` → `sz`,`sz`); `ddzs` → `dzs`,`dzs`. Returns `[]` for characters outside the alphabet.
- `type Mark = 'right' | 'elsewhere' | 'absent'`; `markGuess(guess: string[], answer: string[]): Mark[]` — rights first, then left to right "elsewhere" while unmatched copies remain.
- `typeLetter(current: string[], key: string, lang): string[]` — appends, or for hu merges with the last unit when the result is a digraph/trigraph (`c`+`s`→`cs`, `d`+`z`→`dz`, `dz`+`s`→`dzs`, `s`+`z`→`sz`, `z`+`s`→`zs`, `g`/`l`/`n`/`t`+`y`); ignores keys beyond 5 units; `backspace(current)` removes the last unit.

- [ ] **Step 1: Failing tests:** `toLetters('asztal','hu')` = `['a','sz','t','a','l']`; `toLetters('hosszú','hu')` = `['h','o','sz','sz','ú']`; `toLetters('dzsem','hu')` length 3; `toLetters('straße','de')` 6 units; **Review Focus:** `markGuess` for answer `['k','a','p','u','t']`/guess with two `a` → one marked; `sz` vs `s` never matches; all-right; all-absent; `typeLetter` merges and stops at 5 units.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-25 11:00 `chore: scaffold Word guess; alphabets and letter units`; 13:00 `feat(engine): guess marking with repeated letters`.

### Task 10: Word lists

**Files:** `src/words/<lang>/answers.txt`, `accepted.txt`, `dental.txt`, `src/words/SOURCES.md` (source URL, licence text or name, date, filter used), `scripts/build-wordlists.ts` (`npm run words:build`, reproducible filter from a downloaded source file to `accepted.txt`), `src/logic/words.ts`, `words.test.ts`.

**Interfaces — Produces:**
- Files: one lowercase word per line, sorted, UTF-8, plain spelling (letter units derived with `toLetters`).
- `loadWords(lang): Promise<{ answers: string[][]; accepted: Set<string>; dental: string[][] }>` — lazy `import('…?raw')` per language; `accepted` keys are units joined by `|`, and include every answer and dental word.
- Sources: **en** — SCOWL / 12dicts-style permissive list (size ≤ 50, no proper nouns); **hu** — magyarispell `hu_HU.dic` stems (MPL-1.1 tri-licence), base forms only; **de** — a permissive source if one exists, otherwise a hand-curated `accepted.txt` of ≥ 3000 words (GPL-only sources such as igerman98 are not allowed). Filters: exactly 5 letter units, only alphabet letters, no capitalised entries (proper nouns), no abbreviations. hu: words containing `c` directly followed by `s`, `z` followed by `s`, or `d` followed by `z` that a hand check finds to be split readings are removed from `answers.txt`; the greedy tokeniser is otherwise trusted for `accepted.txt`.
- Answers: ≥ 500 common base-form words per language, hand-curated, no offensive/obscure/proper nouns/inflected forms; dental: ≥ 40 per language (five letter units, e.g. en `tooth`, `crown`, `floss`, `brush`, `molar`; hu `fogkő`, `korona` is 6 — the test decides).

- [ ] **Step 1: Failing tests:** per language: every answer and dental word has exactly 5 units and is in `accepted`; counts ≥ 500 / ≥ 40 (de accepted ≥ 3000); no duplicates; no uppercase; a 30-word blocklist of offensive words per language is absent; `SOURCES.md` names a licence for every downloaded file.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-25 15:30 `feat(words): accepted-guess lists from licensed sources`; 18:00 `feat(words): curated answers and dental words in three languages`.

### Task 11: Word guess play, scoring, saves and UI

**Files:** `src/logic/play.ts`, `src/logic/scoring.ts`, `src/logic/session.ts`, `src/WordGuessGame.tsx`, `src/WordGuessGame.module.css`, `src/components/GuessGrid.tsx`, `src/components/Keyboard.tsx`, `src/components/Setup.tsx`; tests for each + `WordGuessGame.test.tsx`, `finish.test.tsx`, `touch.test.tsx`, `regressions.test.tsx`.

**Interfaces — Produces:**
- One run = a streak. `type Round = { answer: string[]; guesses: string[][]; marks: Mark[][]; current: string[] }`; `type PlayState = { lang: WordLang; dental: boolean; hard: boolean; order: number[] /* seeded shuffle of answer indices */; index: number; round: Round; solved: number; score: number; over: boolean }`.
- Actions: `type(key)`, `backspace()`, `submit(): 'ok' | 'short' | 'unknown' | 'hard-rule'` (unknown/short/hard-rule cost no try), `nextRound()`. Hard mode: a guess must keep every `right` letter in place and include every `elsewhere` letter.
- `wordScore({ tries, streak, hard }) = round(20 × (7 − tries) × min(3, 1 + 0.1 × (streak − 1)) × (hard ? 1.25 : 1))` per solved word (`streak` = 1 for the first word); the run total is clamped to `MAX_SCORE = 5000`. The run ends when a round fails (answer shown) or on Finish early (keeps the total).
- Session `{ v: 1, play: PlayState, seconds }`; on restore with `play.lang` ≠ UI language: a card "Keep playing in <lang> / Start new" — keep finishes the current round in the saved language, then continues in the UI language.
- UI: 6×5 grid; marks: right = filled tile + ✓ corner mark, elsewhere = outlined tile + • mark, absent = dimmed tile + ✕ mark, `aria-label` in words; on-screen keyboard per language (hu includes digraph and accented keys, rows fitting 375 px with keys ≥ 30 px wide), keys show the best mark so far; invalid guess: message + shake (none with reduced motion). Physical keyboard: letters, Backspace, Enter; mid-round language switch asks before starting a new round.

- [ ] **Step 1: Failing tests:** score table: 1st word in 3 tries = 80; 21st word in 1 try, hard = 450; clamp at 5000; unknown word refused and costs no try; hard-rule refusal; six misses ends the run with the answer shown and `onGameOver(total)`; answers never repeat in 50 rounds; **Review Focus:** hu typing `c`,`s` → one `cs` tile; `d`,`z`,`s` → `dzs`; Backspace removes `cs` whole; sixth unit ignored; `ő` accepted; **Review Focus:** restore with a changed UI language shows the keep/new card and "keep" uses the saved language; finish early keeps the total; touch keyboard types; regressions: Space on the result card after clicking a key.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-26 09:30 `feat: rounds, streak scoring and saves`; 12:00 `feat(ui): guess grid, keyboards and setup`.

### Task 12: Word guess dental, languages, rules, demo, docs

**Files:** `src/i18n.ts`, `src/rules.tsx` (diagram: one guess showing the three marks with their symbols), `src/demo/WordGuessDemo.tsx` (autopilot: picks the accepted word consistent with all marks that covers the most untried common letters; one letter per 150 ms; English list unless the UI language differs), READMEs ×3 (naming the word-list sources and licences), `CHANGELOG.md` (1.0.0 — 2026-12-26), version 1.0.0; tests `dental.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, demo test.

- Dental: answers from `dental.txt`, tooth motif on the grid frame, clinic palette; marks keep their symbols.
- [ ] **Step 1: Failing tests:** dental round's answer comes from the dental list; rules in three languages; demo solves rounds under fake timers without storage writes and never guesses a word inconsistent with earlier marks.
- [ ] **Step 2–4:** RED → GREEN → check. **Step 5: Commit** 12-26 14:30 `feat: dental mode, languages, rules, demo and docs (v1.0.0)`.

### Task 13: Portal v3.4.0, family docs, deploy zip, thumbnails, push

- AGC: `npm run sync:pull -- reversi`, `-- mahjong`, `-- wordguess`; `node scripts/write-app-manifests.mjs`; `apps/portal/package.json` deps; `npm install`; `apps/portal/src/games.ts`; `packages/ui/src/Icons.tsx` `IconReversi` (two discs, one ringed), `IconMahjong` (stacked tiles with a numeral), `IconWordguess` (five tiles with a ✓) + `GAME_ICONS`; portal tag label `Word` (en „Word”, hu „Szójáték”, de „Wortspiel”) with a test; `arcade-api/_config.example.php` caps (`reversi` 1500, `mahjong` 3000, `wordguess` 5000, commented like the others); landing headline "Twenty-one classics, one home." (hu/de equivalents); version **3.4.0**, `APP_VERSION '3.4'`; README ×3, CLAUDE.md game list, CHANGELOG, DEPLOY.md; `scripts/mobile-smoke.mjs` covers the new ids.
- The 18 older game repos: README family table rows for the three new games, "one of the twenty-one games", CHANGELOG patch release, version patch bump. The three new repos get the full family table too.
- Thumbnails: `/Users/Zoli/Sites/Personal-DulZoltan/site/public/assets/arcade/reversi.jpg|mahjong.jpg|wordguess.jpg`, shot from the portal demos in dental mode with headless chromium at the size/quality of `dama.jpg`; three more cards on the site's Arcade page (hu/en/de), "huszonegy" wording. That repo uses today's dates and is **committed, not pushed**; leave the unrelated `logo.png` change alone.
- Deploy zip `arcade-deploy/arcade-v3.4.0.zip` like v3.3.2 (portal build + `_config` notes).
- [ ] `npm run check` in all 22 repos → PASS; `CHROMIUM_PATH=… node scripts/mobile-smoke.mjs` → all 21 games PASS; browser look at the portal (21 cards, the three demos animate, each new game plays, hu/de, dental, 375 px and 1280 px).
- [ ] **Commit** 18 games 12-26 16:00 `docs: list all twenty-one arcade games; release vX.Y.Z`; 3 new games 12-26 16:10 `docs: family table`; AGC 12-26 16:30 `feat: integrate Reversi, Mahjong solitaire and Word guess (v3.4.0)`, 18:00 `docs: twenty-one games, deploy notes`.
- [ ] `gh repo create` for the three new repos (description + topics like Checkers-Game), push all 22 repos, CI green in each.
- [ ] Hand to Zoltán: the deploy zip path, the thumbnails/site commit, the three `max_score` lines for the live `_config.php`.
