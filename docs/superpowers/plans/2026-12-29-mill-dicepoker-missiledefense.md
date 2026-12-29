# Mill, Dice poker, Missile defence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Mill, Dice poker and Missile defence to the arcade as standalone repos mirrored into the portal (v3.5.0, twenty-four games), each with everything the v3.4.1 games have.

**Architecture:** Mill and Dice poker are scaffolded from Reversi-Game (the newest board game, with every v3.4.1 fix: rules dialog, finish early, touch, full screen, overlay Space/Enter + "Start over?" Enter regression tests, three READMEs). Missile defence takes the same shell and copies the canvas loop pattern of Space-Invaders-Game (`useAnimationFrame`, `useCanvasPalette`, fixed-step `game.ts`, `persist.ts` snapshot, autopilot). Pure engines in `src/logic/` with exhaustive unit tests, a React UI on top, a demo. No new kit features: only the registry, colours, tags and icons grow.

**Tech Stack:** React 18.3, Vite 5.4, TypeScript 5.6, Vitest 2.1 + jsdom, ESLint 9, vite-node for scripts; kit APIs `useArcadeRun`, `useRunTimer`, `useRestoredSession`, `useSessionAutosave`, `StatPanel`, `GameOverlay`, `KeyHelp`, `SaveBadge`, `FinishButton`, `Rules`, `TouchPad`, `useIsTouch`, `useMessages`, `useLang`, `useDental`, `formatNumber`, `DuelDifficulty`, `DUEL_BASE_POINTS` (easy 100 / medium 250 / hard 500), dental icons.

**Spec:** `docs/superpowers/specs/2026-12-29-mill-dicepoker-missiledefense-design.md`

## Global Constraints

- Commit only as `Zoltán Dul <zoltan.dul@gmail.com>`, never any AI attribution, Conventional Commits. Use the helper `/private/tmp/claude-501/s/892564623113/scratchpad/dated-commit.sh <repo-dir> "<YYYY-MM-DD HH:MM:SS>" "<msg>" <paths…>`: author = committer date = the given time `+0100`; it refuses a date earlier than the repo's last commit and a 7th commit on the same day in that repo. For a brand-new repo, `git init -b main` first.
- Dates from **2026-12-29**, **max 6 commits per day per repo**, monotonic per repo, times 09:00–19:00, work in series (Mill → Dice poker → Missile defence → portal). Dates in the table below; extra fix commits take the next free slot under the cap (next day if needed).
- Ids / repos / names / tags: `mill` → `Mill-Game` (en „Mill”, hu „Malom”, de „Mühle”, tag `Strategy`); `dicepoker` → `Dice-Poker-Game` (en „Dice Poker”, hu „Kockapóker”, de „Würfelpoker”, tag `Dice` — a new tag, portal label en „Dice”, hu „Kocka”, de „Würfel”); `missiledefense` → `Missile-Defense-Game` (en „Missile Defence”, hu „Rakétavédelem”, de „Raketenabwehr”, tag `Shooter`).
- Colours: `--game-mill: #7fa8c8` / light `#2f5f88`; `--game-dicepoker: #c9c060` / `#7a7410`; `--game-missiledefense: #ff6f6f` / `#c03030`.
- Score caps: `mill` **1500**, `dicepoker` **1000**, `missiledefense` **999999**.
- en/hu/de via `useMessages` with a typed `Messages<K>`; numbers via `formatNumber(n, lang)`. Dental via `useDental()`. Stat labels fit at 375 px in all three languages (short game-local labels).
- Never colour alone: every state shown by colour also has a shape, pattern, icon, outline or text (Zoltán is colour-blind).
- No name, art or look of a commercial game: never "Yahtzee", "Yatzy", "Missile Command" in code, copy or docs.
- Kit edited only in `packages/kit/src`, then `npm run sync:kit`. `npm run check` green in every touched repo before each commit.
- Rules/scoring are pure functions with tests; saves only through `useSessionAutosave`/`useRestoredSession`; hotkeys start with `shouldIgnoreKey`.
- Every game ships the standard test files like Reversi: `<Name>Game.test.tsx`, `dental.test.tsx`, `finish.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, `touch.test.tsx`, `regressions.test.tsx` (overlay cards take Space/Enter from board controls and click-focused setup controls; keyboard-focused setup buttons keep their key; Enter confirms the "Start over?" card — copy Reversi's `keyStaysOnControl` pattern and its tests).
- Every game: Rules dialog (`src/rules.tsx` with a diagram), Finish early (ranks the shown score, even 0), touch controls, full screen, `README.md`/`README.hu.md`/`README.de.md`, `CHANGELOG.md`, community files from `scripts/repo-docs.mjs`, CLAUDE.md with the commit rules, CI workflow; the play area fits 375 px wide without horizontal scroll.
- New GitHub repos: `gh repo create ZoliQua/<Repo> --public` with description and topics like Reversi-Game; push only in Task 14. No upload to the cPanel host. Never touch Saecula-Strategy-Game. The live `arcade-api/_config.php` is never created.

## Review Focus

- Mill: closing two mills with one move still removes exactly one piece; a removal when every opponent piece is in a mill may take from a mill; a side reduced to 3 pieces flies while the other still slides; the side to move with no legal slide loses at once — tests in Task 2.
- Mill AI: a hard search from a flying-phase position (huge branching) returns within its budget and never freezes the UI — tests in Task 3.
- Dice poker: a row already filled can never be picked again; a fourth roll is impossible; a zero may be written into any empty row; five alike scores in Full house and Poker; the upper bonus appears exactly at 63 — tests in Tasks 6 and 8.
- Missile defence: a tab switch, a resize or a slow frame never makes missiles jump past cities (fixed-step with a capped catch-up, paused when hidden); tapping with no ammo left anywhere does nothing and says so — tests in Tasks 10 and 12.
- Resume after reload: Mill during a pending removal (still pending, the same side removes); Dice poker between the 2nd and 3rd roll with dice held (held set and rolls left restored, same next roll from the seed); Missile defence mid-wave (restores paused) — tests in Tasks 4, 8, 11.

## Dates

| Task | Repo: date / times |
|---|---|
| 0 this plan | AGC 12-29 09:30 |
| 1 kit registry, colours, tag | AGC 12-29 10:00; 21 games 12-29 10:15 (`chore(kit): sync vendored kit`) |
| 2 Mill scaffold + rules engine | Mill 12-29 11:00, 13:30 |
| 3 Mill AI | Mill 12-29 16:00 |
| 4 Mill scoring, saves, UI | Mill 12-29 17:30, 18:50 |
| 5 Mill dental, i18n, rules, demo, docs | Mill 12-30 09:30 |
| 6 Dice poker scaffold, dice, score sheet | Dice 12-30 10:30, 13:00 |
| 7 Dice poker AI | Dice 12-30 15:30 |
| 8 Dice poker play, scoring, saves, UI | Dice 12-30 17:00, 18:40 |
| 9 Dice poker dental, i18n, rules, demo, docs | Dice 12-31 09:30 |
| 10 Missile defence scaffold + simulation | Missile 12-31 10:30, 13:00 |
| 11 Missile defence waves, scoring, saves | Missile 12-31 15:30 |
| 12 Missile defence canvas UI and controls | Missile 12-31 17:00, 18:40 |
| 13 Missile defence dental, i18n, rules, demo, docs | Missile 2027-01-01 09:30 |
| 14 Portal v3.5.0, family docs, deploy zip, thumbnails, push | 21 games 01-01 11:00; 3 new games 01-01 11:10; AGC 01-01 11:30, 13:00 |

---

### Task 1: Register the three games

**Files (Arcade-Game-Center):**
- Modify: `packages/kit/src/types.ts` (add `'mill' | 'dicepoker' | 'missiledefense'` to `ArcadeGameId`), `packages/kit/src/registry.ts` (entries per Global Constraints, repo URLs `https://github.com/ZoliQua/<Repo>`, taglines en/hu/de, `colorVar`), `packages/kit/src/arcade.css` (colours per Global Constraints, both themes)
- Modify: `scripts/repo-docs.mjs` `REPOS` and `scripts/sync-games.mjs` `GAMES` (three entries each)

- [ ] **Step 1:** Failing case in the kit registry test: `GAMES.map(g => g.id)` contains the three ids; each has a non-empty tagline in en/hu/de; its `colorVar` is defined in `arcade.css` for both themes.
- [ ] **Step 2–4:** `npx vitest run packages/kit` → FAIL → implement → PASS.
- [ ] **Step 5:** `npm run sync:kit`; `npm run check` in each of the 21 game repos → PASS (fix any failure before committing). AGC typecheck may fail only on portal maps that need the new ids (`games.ts`, `GAME_ICONS`, tag labels); they land in Task 14. Do not push anything before Task 14.
- [ ] **Step 6: Commit** AGC 12-29 10:00 `feat(kit): register Mill, Dice poker and Missile defence`; each game 12-29 10:15 `chore(kit): sync vendored kit`.

### Task 2: Mill scaffold and rules engine

**Files:** new repo `/Users/Zoli/Code/Games/Arcade-Games/Mill-Game/`, scaffolded from Reversi-Game (configs, CI, `src/test/setup.ts`, vendored kit, `src/App.tsx` with `<ArcadeShell gameId="mill">`, `src/index.ts`, community files via `node ../Arcade-Game-Center/scripts/repo-docs.mjs mill`, CLAUDE.md, `passWithNoTests`, package `mill-game`, version `0.1.0`). Create `src/logic/board.ts`, `src/logic/game.ts` + tests.

**Interfaces — Produces:**
- `type Side = 'light' | 'dark'`; `type Point = number` (0–23: outer ring 0–7, middle 8–15, inner 16–23, clockwise from the top-left corner; odd indices are midpoints that connect rings); `ADJACENT: number[][]`; `MILLS: [number, number, number][]` (16 lines).
- `type Phase = 'place' | 'move'`; `type GameState = { board: (Side | null)[]; toMove: Side; inHand: Record<Side, number>; pendingRemoval: boolean; lastMove: { from: number | null; to: number } | null; millLine: [number, number, number] | null; quietMoves: number; seen: Record<string, number>; history: GameState[] /* capped 60, without nested history */; result: null | { winner: Side | null; reason: 'pieces' | 'blocked' | 'repetition' | 'quiet' | 'resign' } }`.
- `newGame(): GameState` (light moves first, 9 in hand each); `phaseOf(state, side): Phase | 'fly'` (fly when in hand 0 and 3 pieces on board); `legalMoves(state): { from: number | null; to: number }[]`; `removable(state): number[]` (opponent pieces not in a mill, or all of them if every one is in a mill); `play(state, move): GameState` (sets `pendingRemoval` when a new mill is formed — at most one removal per move); `remove(state, point): GameState`; `piecesOf(state, side): number` (board + in hand).
- End: after a removal or move, the side to move loses with fewer than 3 pieces total or no legal move (in move phase); draw on the same position + side to move seen 3 times, or 50 moves each (`quietMoves` ≥ 100) in move/fly phase without a mill.

- [ ] **Step 1: Failing tests:** `MILLS` has 16 lines and `ADJACENT` is symmetric with 32 edges; opening has 24 placements; placing the third of a line sets `pendingRemoval`; `removable` excludes pieces in mills; **Review Focus:** one move closing two mills → one removal only; every opponent piece in mills → `removable` returns all; a side with 3 pieces gets fly moves to every empty point while the opponent with 4 only slides; blocked side to move → `result.reason === 'blocked'`; down to 2 → `'pieces'`; threefold repetition → draw; illegal move throws.
- [ ] **Step 2–4:** RED → GREEN → `npm run check`.
- [ ] **Step 5: Commit** 12-29 11:00 `chore: scaffold Mill with the arcade kit`; 13:30 `feat(engine): placing, sliding, flying, mills and game end`.

### Task 3: Mill AI

**Files:** `src/logic/ai.ts`, `src/logic/evaluate.ts`, `scripts/sim-strength.ts` (`npm run sim:strength`), `ai.test.ts`.

**Interfaces — Produces:**
- `type AiAction = { move: { from: number | null; to: number }; remove: number | null }` — a move and, if it closes a mill, the chosen removal.
- `chooseAction(state: GameState, difficulty: DuelDifficulty, rng: () => number, budgetMs = 400): AiAction` — easy: depth 2 with 30 % random legal action; medium: iterative deepening to depth 4; hard: iterative deepening up to depth 8 within `budgetMs`; negamax α-β over (move + removal) actions with a transposition table; `try/finally` around any in-place mutation (lesson of Reversi v1.0.1). Never returns without a legal action even when the first iteration times out.
- `evaluate(state, side): number` — pieces, closed mills, open two-in-a-lines, blocked opponent pieces, mobility; win/loss as ±10000.

- [ ] **Step 1: Failing tests:** always returns a legal action (removal from `removable` when required); completes a mill when one move away; blocks the opponent's open two at medium/hard; **Review Focus:** hard from a fly-vs-fly fixture returns within `budgetMs + 100` ms in jsdom; same `rng` → same action.
- [ ] **Step 2–4:** RED → GREEN → check. `npm run sim:strength`: hard vs easy ≥ 85 % wins over 40 games, medium vs easy ≥ 65 %; numbers in the commit body.
- [ ] **Step 5: Commit** 12-29 16:00 `feat(ai): α-β search over moves and removals at three levels`.

### Task 4: Mill scoring, saves and UI

**Files:** `src/logic/scoring.ts`, `src/logic/session.ts`, `src/MillGame.tsx`, `src/MillGame.module.css`, `src/components/Board.tsx` (SVG: three squares and four connectors), `src/components/PieceView.tsx`, `src/components/Setup.tsx`, `src/hooks/useAITurn.ts`; tests `scoring.test.ts`, `session.test.ts`, `MillGame.test.tsx`, `finish.test.tsx`, `touch.test.tsx`, `regressions.test.tsx`.

**Interfaces — Produces:**
- One run = one game. `millScore({ outcome, difficulty: DuelDifficulty | null, kept }): number` — win: `min(1500, round(DUEL_BASE_POINTS[d] × (1 + 2 × (kept − 3) / 6)))` (hard win keeping all 9 = 1500); draw: `round(base / 4)`; loss, resign, two-player: 0. `MAX_SCORE = 1500`.
- Session `{ v: 1, opponent: 'pvp' | DuelDifficulty, human: Side, state: GameState, seconds }`, validated by shape on load (bad shape → fresh game).
- UI: setup picks opponent (two players, easy, medium, hard) and side (light moves first). Points are ≥ 44 px tap targets at 375 px; legal destinations: a dot; selected piece: lifted + outline; last move: from/to markers; a new mill: a line drawn across its three points and a 1.5 s "Mill!" banner; pending removal: removable pieces get a dashed ring and a status line "Remove a piece". Light solid, dark with a ring pattern. Stat panel: per side "in hand" and "on board" with the side's pattern icon. Undo only vs easy (undoes the AI reply too). Keyboard: arrows move focus along lines to the neighbouring point, Space/Enter select/place/remove.
- Finish early = resign: `onGameOver(0, { finished: true })`.

- [ ] **Step 1: Failing tests:** score table: hard win keeping 9 = 1500, medium win keeping 5 = 417, easy draw = 25, pvp win = 0; session round-trip and rejection of a malformed save; UI: start vs easy → tap a point → AI answers; tapping an illegal point does nothing; AI mill → AI removes and the banner shows; **Review Focus:** saved game with a pending human removal resumes with the dashed rings and the same side removes; saved game with the AI to move: AI moves exactly once; finish early; touch tap plays; regressions: Space on the result card after tapping a point starts a new game; Enter on "Start over?".
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-29 17:30 `feat: scoring and saves`; 18:50 `feat(ui): board, setup, mills and AI turns`.

### Task 5: Mill dental, languages, rules, demo, docs

**Files:** `src/i18n.ts`, `src/rules.tsx` (diagram: a closed mill and a slide along a line), `src/demo/MillDemo.tsx` (AI vs AI medium, 700 ms per action, freezes when `active` is false, no storage), READMEs ×3, `CHANGELOG.md` (1.0.0 — 2026-12-30), version 1.0.0; tests `dental.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, demo test.

- Dental: light = `Tooth`, dark = `DecayedTooth` (shapes differ in both skins), clinic palette.
- [ ] **Step 1: Failing tests:** dental renders `data-testid="mill-piece-tooth"`; language switch keeps the position; rules in three languages; demo plays under fake timers without storage writes.
- [ ] **Step 2–4:** RED → GREEN → check. **Step 5: Commit** 12-30 09:30 `feat: dental mode, languages, rules, demo and docs (v1.0.0)`.

### Task 6: Dice poker scaffold, dice and score sheet

**Files:** new repo `Dice-Poker-Game` (scaffold as Task 2, `gameId="dicepoker"`, package `dice-poker-game`); `src/logic/rng.ts`, `src/logic/dice.ts`, `src/logic/sheet.ts`; tests for each.

**Interfaces — Produces:**
- `type Face = 1 | 2 | 3 | 4 | 5 | 6`; `type Dice = [Face, Face, Face, Face, Face]`; `rng.ts`: `makeRng(seed: number): { next(): number; state(): number }` (mulberry32, state serialisable).
- `roll(dice: Dice | null, held: boolean[], rng): Dice` — rerolls only the unheld dice (all five when `dice` is null).
- `type RowId = 'ones' | 'twos' | 'threes' | 'fours' | 'fives' | 'sixes' | 'pair' | 'three' | 'full' | 'small' | 'large' | 'poker' | 'chance'`; `ROWS: RowId[]` (that order); `rowScore(row, dice): number` per the spec table (pair = highest pair sum; three = 3 × the face with ≥ 3; full = sum when counts are 3+2 or 5; small = 15 for 1–5; large = 20 for 2–6; poker = 50 for five alike; chance = sum; four alike counts as pair and three).
- `type Sheet = Partial<Record<RowId, number>>`; `upperTotal(sheet)`, `upperBonus(sheet): 0 | 35` (≥ 63), `sheetTotal(sheet)`, `isComplete(sheet)`; `write(sheet, row, dice): Sheet` throws when the row is filled.

- [ ] **Step 1: Failing tests:** `rowScore` table: `[6,6,6,6,6]` → pair 12, three 18, full 30, poker 50, chance 30, sixes 30; `[1,2,3,4,5]` small 15, large 0; `[2,3,4,5,6]` large 20; `[3,3,3,5,5]` full 19; `[4,4,4,4,2]` pair 8, three 12, full 0; **Review Focus:** upper 62 → bonus 0, 63 → 35; writing a filled row throws; zero allowed in any empty row; best possible sheet totals 315; `roll` keeps held dice; same seed → same rolls.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-30 10:30 `chore: scaffold Dice poker with the arcade kit`; 13:00 `feat(engine): dice, holds and the 13-row score sheet`.

### Task 7: Dice poker AI

**Files:** `src/logic/ai.ts`, `scripts/sim-strength.ts`, `ai.test.ts`.

**Interfaces — Produces:**
- `chooseHold(dice: Dice, rollsLeft: 1 | 2, sheet: Sheet, difficulty: DuelDifficulty, rng): boolean[]` — hard: exact expected value over all 32 holds (enumerate the rerolls; for `rollsLeft = 2` one level deeper with a cached greedy second hold), the value of a final dice set = best `rowScore` minus a per-row opportunity cost table (bonus progress for upper rows, average value for poker/large); medium: EV with `rollsLeft = 1` only; easy: keep the most common face, 25 % random.
- `chooseRow(dice: Dice, sheet: Sheet, difficulty, rng): RowId` — best score minus opportunity cost; easy: highest immediate score.
- Pure and synchronous; hard finishes a turn's decisions in < 50 ms in jsdom.

- [ ] **Step 1: Failing tests:** always returns 5 booleans / an empty row; with `[6,6,6,6,2]` and poker open holds the four sixes; with `[1,2,3,4,6]` and small open holds 1–4 (or 2–4 + …) and never rerolls all; picks poker for five alike when open; hard decision time < 50 ms; same rng → same choice.
- [ ] **Step 2–4:** RED → GREEN → check. `npm run sim:strength`: average solo sheet over 500 games — hard ≥ 190, medium ≥ 170, easy ≤ 160 (if a threshold proves unreachable for a sound strategy, record the measured numbers and the ruling in the commit body); numbers in the commit body.
- [ ] **Step 5: Commit** 12-30 15:30 `feat(ai): expected-value holds and row choice at three levels`.

### Task 8: Dice poker play, scoring, saves and UI

**Files:** `src/logic/play.ts`, `src/logic/scoring.ts`, `src/logic/session.ts`, `src/DicePokerGame.tsx`, `src/DicePokerGame.module.css`, `src/components/DieView.tsx` (SVG pips, optional numeral), `src/components/ScoreSheet.tsx`, `src/components/Setup.tsx`, `src/hooks/useAITurn.ts`; tests for each + `DicePokerGame.test.tsx`, `finish.test.tsx`, `touch.test.tsx`, `regressions.test.tsx`.

**Interfaces — Produces:**
- `type Mode = 'solo' | DuelDifficulty`; `type PlayState = { mode: Mode; seed: number; rngState: number; turn: 'human' | 'ai'; dice: Dice | null; held: boolean[]; rollsLeft: 0 | 1 | 2 | 3; sheets: { human: Sheet; ai: Sheet }; over: boolean }`; actions `rollDice(state)` (refused when `rollsLeft` is 0), `toggleHold(state, i)` (only after the first roll), `pickRow(state, row)` (only after at least one roll, empty rows only), turn passes to the AI in vs-AI mode; game over when every sheet is complete.
- `dicePokerScore({ mode, human, ai }): number` — solo: `sheetTotal(human)`; vs AI: `sheetTotal(human) + (win ? {easy:100, medium:200, hard:300}[d] : 0)`; `MAX_SCORE = 1000`. Finish early ranks the current human total (no win bonus).
- Session `{ v: 1, play: PlayState, seconds }`, validated by shape.
- UI: five dice in a row (≥ 52 px each at 375 px); held dice move to a "held" strip **and** carry a lock label; Roll button "Roll (2 left)"; the sheet lists 13 rows + upper bonus + total, empty rows show the preview score for the current dice in a muted style **with** a "+" prefix, filled rows show the value and a ✓; vs AI: two columns (You / AI), the AI's turn plays one action per 700 ms with its holds visible. "Show numbers on dice" toggle. Keyboard: 1–5 toggle hold, R or Space roll, arrows + Enter pick a row. Tumble animation 300 ms (none with reduced motion).

- [ ] **Step 1: Failing tests:** score table: solo 250 = 250, hard win with 220 = 520, medium loss with 180 = 180, clamp at 1000; UI: roll → hold die 2 → roll keeps it; **Review Focus:** fourth roll refused (button disabled); a filled row cannot be picked; picking a zero row writes 0 after a confirm; vs AI: after the human's pick the AI plays exactly one turn; **Review Focus:** resume between the 2nd and 3rd roll with dice held restores held set, rolls left and the same next roll; finish early ranks the total; touch tap holds; regressions: Space on the result card after tapping a die; Enter on "Start over?".
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-30 17:00 `feat: turns, scoring and saves`; 18:40 `feat(ui): dice, score sheet, setup and AI turns`.

### Task 9: Dice poker dental, languages, rules, demo, docs

**Files:** `src/i18n.ts` (row names: hu „Egyesek … Hatosok, Pár, Drill, Full, Kis sor, Nagy sor, Póker, Esély”; de „Einser … Sechser, Paar, Drilling, Full House, Kleine Straße, Große Straße, Poker, Chance”), `src/rules.tsx` (diagram: one roll, a hold, the sheet preview), `src/demo/DicePokerDemo.tsx` (medium AI playing a solo sheet, one action per 700 ms, restarts when complete), READMEs ×3, `CHANGELOG.md` (1.0.0 — 2026-12-31), version 1.0.0; tests `dental.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, demo test.

- Dental: pips become small teeth (same counts and layout), clinic palette; numerals option unchanged.
- [ ] **Step 1: Failing tests:** dental renders `data-testid="die-pip-tooth"`; language switch keeps the sheet; row names and rules in three languages fit (no stat label over the 375 px budget); demo plays under fake timers without storage writes.
- [ ] **Step 2–4:** RED → GREEN → check. **Step 5: Commit** 12-31 09:30 `feat: dental mode, languages, rules, demo and docs (v1.0.0)`.

### Task 10: Missile defence scaffold and simulation

**Files:** new repo `Missile-Defense-Game` (scaffold as Task 2, `gameId="missiledefense"`, package `missile-defense-game`; copy `useAnimationFrame` and `useCanvasPalette` from Space-Invaders-Game); `src/logic/constants.ts`, `src/logic/types.ts`, `src/logic/rng.ts`, `src/logic/game.ts`; tests.

**Interfaces — Produces:**
- Field `FIELD_W = 320`, `FIELD_H = 400` logical units, ground at `GROUND_Y = 372`; 6 cities at fixed x, 3 sites at x 24 / 160 / 296.
- `type Missile = { id; x0; y0; x; y; tx; ty; speed; splitAt: number | null }`; `type Interceptor = { id; site: 0 | 1 | 2; x; y; tx; ty }`; `type Burst = { x; y; r; age }`; `type GameState = { tick; wave; phase: 'playing' | 'wave-clear' | 'over'; missiles; interceptors; bursts; cities: boolean[6]; ammo: [number, number, number]; sitesAlive: boolean[3]; score; spawnQueue: { at: number; missile: Missile }[]; rngState; bonusCitiesEarned: number }`.
- `step(state, dtMs = 1000 / 60): GameState` — fixed step; moves missiles and interceptors; a burst grows to `BURST_R = 22` over 30 ticks then fades over 20; a missile inside a burst is destroyed (+points); a missile reaching the ground destroys the city or site it targets (sites lose their ammo for the wave); splitters split into 2–3 at `splitAt`.
- `fire(state, x, y, site?: 0 | 1 | 2): { state: GameState; fired: boolean }` — nearest live site with ammo when `site` is omitted; `fired: false` when no site has ammo or the point is below `GROUND_Y - 24`.
- `advance(state, elapsedMs): GameState` — runs whole steps, at most 8 per call (catch-up cap).

- [ ] **Step 1: Failing tests:** a missile aimed at city 2 destroys it on arrival; a burst at a missile's path destroys it and adds points; nearest-site choice; site with 0 ammo skipped; **Review Focus:** `fire` with all ammo gone → `fired: false`, state unchanged; `advance(state, 5000)` runs only 8 steps; a splitter splits into ≥ 2 missiles; same seed → same simulation over 2000 steps.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-31 10:30 `chore: scaffold Missile defence with the arcade kit`; 13:00 `feat(engine): missiles, interceptors, bursts and impacts`.

### Task 11: Missile defence waves, scoring and saves

**Files:** `src/logic/waves.ts`, `src/logic/scoring.ts`, `src/logic/persist.ts`, tests.

**Interfaces — Produces:**
- `waveSpec(wave: number): { count: number; speed: number; splitChance: number; interval: number; ammo: number }` — wave 1: 10 missiles, slow, no splitters, 10 ammo per site; count +2 per wave up to 30, speed +8 % per wave up to ×3, splitters from wave 3; ammo stays 10 per site.
- `missilePoints(wave, splitter) = 25 × multiplier (splitter: 50 × multiplier)`; `multiplier(wave) = min(6, 1 + floor((wave − 1) / 2))`; end-of-wave bonus `(100 × cities alive + 5 × unused ammo) × multiplier`; a destroyed city is rebuilt at each 10 000-point threshold (max 1 per threshold); run over when all 6 cities are gone. `MAX_SCORE = 999999` (clamped).
- `persist.ts`: `toSaved(state)`, `fromSaved(raw): GameState | null` (validated; unknown shape → null); the session saves the full state each second and on wave clear; restore starts **paused**.

- [ ] **Step 1: Failing tests:** wave table rows 1, 3, 10, 20; multiplier caps at ×6; wave bonus with 4 cities + 7 ammo at wave 1 = 435; city rebuilt at 10 000 and not twice for the same threshold; last city lost → `phase: 'over'`; **Review Focus:** `fromSaved(toSaved(s))` equals `s` mid-wave with bursts in flight; malformed save → null.
- [ ] **Step 2–4:** RED → GREEN → check.
- [ ] **Step 5: Commit** 12-31 15:30 `feat: waves, scoring, city bonus and saves`.

### Task 12: Missile defence canvas UI and controls

**Files:** `src/MissileDefenseGame.tsx`, `src/MissileDefenseGame.module.css`, `src/components/Field.tsx` (canvas, DPR-aware, scaled to the column), `src/logic/draw.ts`, `src/hooks/useMissileKeyboard.ts`; tests `MissileDefenseGame.test.tsx`, `finish.test.tsx`, `touch.test.tsx`, `regressions.test.tsx`, `draw.test.ts`.

**Interfaces — Produces:**
- Shapes per spec: enemy = thin solid trail + diamond head; interceptor = dashed trail + cross-hair target marker; burst = outlined ring; city = skyline silhouette, rubble = low broken silhouette; site = dome with its ammo count as a number. `draw.ts` exports `shapeFor(kind): 'diamond' | 'crosshair' | 'ring' | 'skyline' | 'rubble' | 'dome'` for tests.
- Pointer: `pointerdown` fires at the field point (touch: 12 logical units above the touch point). Keyboard (behind `shouldIgnoreKey`): arrows move a cross-hair 6 units per press (held: repeat), A/S/D or 1/2/3 fire from that site, Space from the nearest, P pause. "No ammo" status line when a fire is refused. Paused automatically when the tab is hidden or the window loses focus; resume needs a tap/key.
- Stat panel: score, wave, cities left, ammo total (short labels per language). Finish early ranks the shown score.

- [ ] **Step 1: Failing tests:** start → tap the field → an interceptor exists; A fires from site 0; **Review Focus:** `visibilitychange` to hidden pauses and no steps run; tap with no ammo shows the status line; game over calls `onGameOver(score)` once; finish early; touch fires above the touch point; regressions: Space on the result card after tapping the field; Enter on "Start over?"; `shapeFor` returns six distinct shapes.
- [ ] **Step 2–4:** RED → GREEN → check. Look at it in the browser at 375 px and 1280 px (field fills the width, ground row visible above the thumb area).
- [ ] **Step 5: Commit** 12-31 17:00 `feat(ui): canvas field, shapes and pointer fire`; 18:40 `feat(ui): keyboard aim, pause on hide and status`.

### Task 13: Missile defence dental, languages, rules, demo, docs

**Files:** `src/i18n.ts`, `src/rules.tsx` (diagram: a missile, an interceptor and a burst), `src/logic/autopilot.ts` (fires at the lowest missile's predicted point, at most one interceptor per missile), `src/demo/MissileDefenseDemo.tsx` (autopilot, restarts at game over, freezes when `active` is false, no storage), READMEs ×3, `CHANGELOG.md` (1.0.0 — 2027-01-01), version 1.0.0; tests `dental.test.tsx`, `i18n.test.tsx`, `rules.test.tsx`, `autopilot.test.ts`, demo test.

- Dental: missiles drawn as bacteria (same diamond hit shape replaced by a blob with legs — still distinct from the ring and cross-hair), cities as teeth, rubble as broken teeth, interceptors as toothbrush bursts, clinic palette.
- [ ] **Step 1: Failing tests:** dental sets `data-dental="on"` and `shapeFor` stays distinct in dental; language switch keeps the run; rules in three languages; autopilot survives wave 1 in ≥ 9 of 10 seeds; demo steps under fake timers without storage writes.
- [ ] **Step 2–4:** RED → GREEN → check. **Step 5: Commit** 2027-01-01 09:30 `feat: dental mode, languages, rules, demo and docs (v1.0.0)`.

### Task 14: Portal v3.5.0, family docs, deploy zip, thumbnails, push

- AGC: `npm run sync:pull -- mill`, `-- dicepoker`, `-- missiledefense`; `node scripts/write-app-manifests.mjs`; `apps/portal/package.json` deps; `npm install`; `apps/portal/src/games.ts`; `packages/ui/src/Icons.tsx` `IconMill` (three nested squares with three dots on a line), `IconDicepoker` (two dice with pips), `IconMissiledefense` (a trail and a burst ring) + `GAME_ICONS` — outlines only, so they fit both themes; portal tag label `Dice` (en „Dice”, hu „Kocka”, de „Würfel”) with a test; `arcade-api/_config.example.php` caps (`mill` 1500, `dicepoker` 1000, `missiledefense` 999999, commented like the others); landing headline "Twenty-four classics, one home." (hu/de equivalents); version **3.5.0**, `APP_VERSION '3.5'`; README ×3, CLAUDE.md game list, CHANGELOG, DEPLOY.md; `scripts/mobile-smoke.mjs` covers the new ids.
- The 21 older game repos: README family table rows for the three new games, "one of the twenty-four games", CHANGELOG patch release, version patch bump. The three new repos get the full family table too.
- Thumbnails: `/Users/Zoli/Sites/Personal-DulZoltan/site/public/assets/arcade/mill.jpg|dicepoker.jpg|missiledefense.jpg`, shot from the portal demos in dental mode with headless chromium at the size/quality of `reversi.jpg`; three more cards on the site's Arcade page (hu/en/de), "huszonnégy" wording. That repo uses today's dates and is **committed, not pushed**; leave the unrelated `logo.png` change alone.
- Deploy zip `arcade-deploy/arcade-v3.5.0.zip` + `arcade-v3.5.0-config-notes.txt` like v3.4.1 (all nine pending `max_score` lines: dama, sudoku, nonogram, reversi, mahjong, wordguess, mill, dicepoker, missiledefense).
- [ ] `npm run check` in all 25 repos → PASS; `CHROMIUM_PATH=… node scripts/mobile-smoke.mjs` → all 24 games PASS; clipping scan of stat labels at 375 px en/hu/de → 0; browser look at the portal (24 cards, the three demos animate, each new game plays, hu/de, dental, 375 px and 1280 px, no console errors).
- [ ] **Commit** 21 games 01-01 11:00 `docs: list all twenty-four arcade games; release vX.Y.Z`; 3 new games 01-01 11:10 `docs: family table`; AGC 01-01 11:30 `feat: integrate Mill, Dice poker and Missile defence (v3.5.0)`, 13:00 `docs: twenty-four games, deploy notes`.
- [ ] Before pushing: every unpushed commit is by Zoltán Dul only, has no AI text, and no repo has > 6 commits on any new date. `gh repo create` for the three new repos (description + topics like Reversi-Game), push all 25 repos, CI green in each.
- [ ] Hand to Zoltán: the deploy zip path, the site commit, the nine `max_score` lines for the live `_config.php`.
