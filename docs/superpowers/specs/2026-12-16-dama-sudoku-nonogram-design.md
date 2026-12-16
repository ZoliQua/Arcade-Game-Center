# Three new games: Dáma, Sudoku, Nonogram — design

Status: approved (Zoltán Dul, 2026-12-16). Dáma rule sets A + C chosen by Zoltán (switchable). Choices marked *(builder's call)* were not asked.

## Intent

Grow the arcade from 15 to 18 games with a classic two-player strategy board game (Dáma) and two calm logic
puzzles (Sudoku, Nonogram). Each must feel like every other arcade game: same shell, scoring, autosave, languages,
dental mode and mobile behaviour, playable standalone and inside the portal.

**Goals:** feature parity with the v3.2.0 games; three new GitHub repos under ZoliQua; portal release v3.3.0.
**Non-goals:** online multiplayer, puzzle editors, user-uploaded pictures, new kit features beyond what these games
need. **Anti-goals:** a game that relies on colour alone (Zoltán is colour-blind); a Sudoku or Nonogram that can
deal a puzzle with more than one solution; a game that does not work on an iPhone-sized screen.

## Constraints (from the existing system)

- Contract per `docs/ADDING-A-GAME.md` and `CLAUDE.md`: standalone Vite + React 18 + TS repo, `src/arcade/` vendored
  kit (never edited), `<XxxGame embedded onGameOver onRunEnd onStatusChange />` + `<XxxDemo active />`, scoring only
  via `useArcadeRun`, saves via `useSessionAutosave`/`useRestoredSession`, hotkeys behind `shouldIgnoreKey`.
- Everything the v3.2.0 games have: en/hu/de i18n (kit `arcade.lang`), dental mode (kit `arcade.dental`), Rules
  dialog, Finish early, touch controls, full screen, README.md/.hu.md/.de.md, community files from
  `scripts/repo-docs.mjs`, Vitest suites incl. the standard `dental/finish/i18n/rules/touch` tests,
  `npm run check` green, `scripts/mobile-smoke.mjs` passing.
- Portal: registry entry, `--game-<id>` colour, icon, `games.ts`, `max_score` in `_config.example.php` (live
  `_config.php` handed to Zoltán), README family tables in all 18 repos, thumbnails, deploy zip, CHANGELOG.
- Commits as Zoltán Dul only, no AI attribution, Conventional Commits.

## Dates (Zoltán's)

Author and committer dates start **2026-12-16**, at most **6 commits per day per repo**, continuing day by day as long
as the work runs (future dates are accepted). Counting per repo is my reading *(builder's call)*: the kit-sync and
family-table commits in the 15 existing repos do not delay the schedule. Order: Dáma → Sudoku → Nonogram → portal
integration and v3.3.0, **in series** *(builder's call)*: each repo's dates start on the day its work starts, so
Sudoku begins after Dáma's last commit, and so on. The kit/registry change for all three ids goes into the monorepo
first, on 2026-12-16 (each new repo's `ArcadeShell gameId` needs it to compile); its kit-sync commits in the 15
existing repos carry the date of the day they are made, and every repo, old or new, stays within 6 commits per day.
This replaces the old 2026-10-25…11-14 window rule.

## Approaches

1. **Three standalone repos, like every other game (chosen).** Copy the Snake/Minesweeper skeleton, write each
   engine, mirror into `apps/<id>`. Matches the sync/docs scripts and Zoltán's explicit request.
2. One "logic puzzles" repo holding Sudoku and Nonogram as modes (like Solitaire's three modes). Fewer repos, but
   Zoltán asked for separate repos, and the two share almost no engine code.
3. Build inside the monorepo first, extract repos later. Breaks the "repo first, then mirror" flow the scripts expect.

## Dáma (`dama`, repo `Checkers-Game`)

**Rule sets (Zoltán's): switchable at the start of a game.**
- **Hungarian / Russian 8×8:** 12 men each, dark squares; men move diagonally forward, capture forward *and*
  backward; captures are mandatory (free choice among capturing sequences, no maximum rule); kings fly (any distance)
  and capture at a distance; a man reaching the last row mid-capture is crowned and continues as a king.
- **International 10×10:** 20 men each; men capture backward; flying kings; the **maximum-capture** rule is
  mandatory; a man passing the last row mid-capture is not crowned; captured pieces are removed after the sequence
  (no jumping the same piece twice).

**Draws** *(builder's call)*: threefold repetition; 15 (8×8) / 25 (10×10) consecutive king-only moves without a
capture; offered draw accepted by the AI when it is behind.

**Opponents:** vs AI with the kit `DuelDifficulty` easy/medium/hard (α-β minimax with quiescence on captures), or
two players on one device (like Gomoku). Undo against the AI only on easy *(builder's call)*.

**UI:** click/tap a piece to see its legal targets, then the target; drag also works; forced captures are
highlighted by an outline and a marker, not colour alone. White pieces solid, black pieces with a ring pattern;
kings carry a crown glyph. 10×10 fits a phone portrait screen (min cell ≈ 34 px) *(builder's call)*.

**Scoring:** kit duel scoring (as Gomoku/Connect Four), win vs AI by difficulty, bonus for pieces left; 10×10 wins
worth more *(builder's call)*; two-player games do not score. `max_score` 1500.

**Demo:** AI vs AI on the 8×8 board, alternating rule sets between rounds.
**Dental mode:** pieces are teeth (white) and decayed teeth / bacteria (dark), kings a crowned tooth; board in the
clinic palette.

## Sudoku (`sudoku`, repo `Sudoku-Game`)

**My calls:** classic 9×9; puzzles generated in the browser from a seeded RNG, each with a **unique solution**
(checked by a solver), graded into Easy / Medium / Hard / Expert by the logic techniques a human solver needs.
Pencil marks (corner notes), auto-remove notes, undo, optional mistake check (on: wrong digits marked by an icon and
a strike-through), hint (costs points), highlight of same digits / row / column / box by shading **and** outline.
Keyboard (digits, arrows, N for notes), touch number pad.

**Scoring:** base by difficulty, minus time over par, mistakes and hints; Finish early scores 0 for an unsolved
grid. `max_score` 4000.

**Demo:** the autopilot solving a puzzle step by step with its techniques.
**Dental mode:** tooth motif on the grid frame and background; optional "tooth digits" off — digits stay plain
numbers for readability.

## Nonogram (`nonogram`, repo `Nonogram-Game`)

**My calls:** a curated picture set in three sizes — 10×10, 15×15, 20×20 — at least 12 pictures per size in the
normal skin and 12 per size in the dental skin (tooth, molar, toothbrush, mirror, dental chair, floss, implant, …).
Every puzzle is **line-solvable with a unique solution**, verified by a solver in the tests. Mouse/touch: fill,
cross (X), drag to paint a line, row/column clues greyed out and struck through when satisfied. Filled cells and
crosses are different shapes. Undo, hint, optional mistake check. The finished picture is revealed with its name.

**Runs and saves** *(builder's call)*: one run = one picture. The picture in progress is saved and resumed through
the kit session (`useSessionAutosave`/`useRestoredSession`) like every game; switching pictures asks before
discarding it. Which pictures are solved (and the best score each) is a small game-local record via the kit
`storage.ts` JSON helpers under `arcade.nonogram.solved`, shown as checkmarks in the picture picker. No new kit
feature.

**Scoring:** base by size, minus time over par, mistakes and hints. `max_score` 3000.

**Demo:** the line-solver filling a puzzle.
**Dental mode:** switches to the dental picture set and clinic palette.

## Portal integration (v3.3.0)

Registry entries (hu names: Dáma, Szudoku, Nonogram / Japán rejtvény), icons, `games.ts`, `max_score` entries
(`dama` 1500, `sudoku` 4000, `nonogram` 3000) in `_config.example.php` and handed to Zoltán for the live config,
README family tables in all 18 repos, CHANGELOG, thumbnails for the dulzoltan.hu/fejlesztes/arcade showcase cards
(website repo, `site/public/assets/arcade/<id>.jpg`, shot from the portal demos in dental mode with headless chromium,
same size/format as the existing ones), deploy zip in `arcade-deploy/`, mobile smoke test over all games, pushing the
four repos to GitHub (new repos created under ZoliQua). Uploading to the cPanel host is **out of scope**: the zip,
thumbnails and `max_score` lines are handed to Zoltán *(builder's call)*.

## Left to the builder

AI evaluation and search depth, Sudoku grading thresholds, the actual Nonogram pictures and pars, exact score
formulas within the caps above, artwork within the colour-blind rule, commit granularity within the date rule.
