# Three new games: Mill, Dice poker, Missile defence — design

Status: approved (Zoltán Dul, 2026-12-26). Games chosen by Zoltán from `docs/GAME-IDEAS.md`; the short design of each
game below was shown to and approved by Zoltán, with execution without questions and pushing every repo to GitHub at
the end. Choices marked *(builder's call)* were not asked.

## Intent

Grow the arcade from 21 to 24 games. Fill a Hungarian board classic (Mill / Malom), the first dice game (Dice poker /
Kockapóker) and the first new skill game since the arcade's early releases (Missile defence / Rakétavédelem). The last
six games were all board games or puzzles; this round balances that. Each game must feel like every other arcade
game: same shell, scoring, autosave, languages, dental mode and mobile behaviour, playable standalone and inside the
portal.

**Goals:** feature parity with the v3.4.1 games; three new public GitHub repos under ZoliQua; portal release v3.5.0.
**Non-goals:** online multiplayer, a perfect-play Mill database, a level editor, new kit features beyond what these
games need. **Anti-goals:** information carried by colour alone (Zoltán is colour-blind); a commercial game's name,
art or look ("Yahtzee", "Missile Command" and their trade dress are never used); a skill game that cannot be played
with a thumb on an iPhone-sized screen; a Mill AI that freezes the page.

## Constraints (from the existing system)

- Contract per `docs/ADDING-A-GAME.md` and `CLAUDE.md`: standalone Vite + React 18 + TS repo, `src/arcade/` vendored
  kit (never edited), `<XxxGame embedded onGameOver onRunEnd onStatusChange />` + `<XxxDemo active />`, scoring only
  via `useArcadeRun`, saves via `useSessionAutosave`/`useRestoredSession`, hotkeys behind `shouldIgnoreKey`.
- Everything the v3.4.1 games have: en/hu/de i18n (kit `arcade.lang`), dental mode (kit `arcade.dental`), Rules
  dialog, Finish early (ranks the shown score), touch controls, full screen, README.md/.hu.md/.de.md, community files
  from `scripts/repo-docs.mjs`, Vitest suites incl. the standard `dental/finish/i18n/rules/touch` tests and a
  `regressions.test.tsx` for the overlay Space/Enter rule (the `keyStaysOnControl` pattern, including Enter on the
  "Start over?" confirm, as fixed in v3.4.1), `npm run check` green, `scripts/mobile-smoke.mjs` passing.
- Stat labels must fit at 375 px in en/hu/de (use short game-local labels; the kit wraps long ones).
- Portal: registry entry, `--game-<id>` colour, icon, `games.ts`, `max_score` in `_config.example.php` (live
  `_config.php` is not in git and never created: the lines are handed to Zoltán), README family tables in all 24
  repos, thumbnails, deploy zip, CHANGELOG.
- Commits as Zoltán Dul only, no AI attribution, Conventional Commits. Repos are MIT; no third-party assets.

## Dates (Zoltán's rule, continued)

At most **6 commits per day per repo**, monotonic. 2026-12-28 already holds commits in several repos, so this work
starts **2026-12-29** and continues day by day as long as it runs. Counting is per repo; order is Mill → Dice poker →
Missile defence → portal v3.5.0, in series; the kit/registry change for the three ids goes into the monorepo first,
and its kit-sync commits in the 21 existing repos carry the date of the day they are made *(builder's call, as in
v3.4.0)*.

## Approaches

1. **Three standalone repos, like every other game (chosen).** Copy the closest existing skeleton (Reversi for Mill,
   Word guess/Sudoku shell for Dice poker, Space-Invaders/Breakout canvas loop for Missile defence), write each
   engine, mirror into `apps/<id>`. Matches the sync/docs scripts and Zoltán's standing rule.
2. A shared "dice" package in the kit for a later Backgammon. Rejected: Backgammon is only an idea; dice code is small.
3. Build in the monorepo first, extract later. Breaks the "repo first, then mirror" flow the scripts expect.

## Mill (`mill`, repo `Mill-Game`)

Names: en **Mill** (Nine men's morris), hu **Malom**, de **Mühle**.

**Rules:** the standard 24-point board, 9 pieces each, light moves first *(builder's call)*. Phase 1: place in turns.
Phase 2: slide along a line to an adjacent empty point. A player down to 3 pieces may fly to any empty point. Closing a
mill (three in a line) removes one opponent piece, which may not be taken from a mill unless all of the opponent's
pieces are in mills. A player with 2 pieces or no legal move loses. Draw: the same position the third time, or 50
moves each in phases 2–3 without a mill *(builder's call)*.

**Opponents:** vs AI with the kit `DuelDifficulty` easy/medium/hard — α-β search with mill/mobility/blocked-piece
evaluation, iterative deepening on a time budget so it never freezes the page; easy makes deliberate mistakes. Or two
players on one device. Player picks side; Undo against the AI only on easy (as in Dáma and Reversi).

**UI:** points are large tap targets; legal destinations marked by a dot, the last move by a marker, a just-closed mill
by a line drawn across it and an on-screen "Mill!" announcement, removable pieces outlined with a dashed ring when a
removal is pending. Light pieces solid, dark pieces with a ring pattern (as in Dáma/Reversi). Pieces left to place and
pieces on board shown per side with the side's pattern icon. Keyboard: arrows move between points along lines,
Space/Enter selects; touch: tap.

**Scoring:** kit duel scoring (as Reversi): win vs AI by difficulty, bonus by pieces kept; two-player games do not
score. `max_score` 1500.

**Demo:** AI vs AI. **Dental mode:** healthy teeth vs decayed teeth, board in the clinic palette.

## Dice poker (`dicepoker`, repo `Dice-Poker-Game`)

Names: en **Dice poker**, hu **Kockapóker**, de **Würfelpoker**.

**Rules:** five dice, three rolls per turn; between rolls any dice can be held. Each turn fills exactly one empty row
of a 13-row score sheet (a zero is allowed):

| Row | Score |
|---|---|
| Ones … Sixes | sum of that face |
| Upper bonus | +35 if the six upper rows total ≥ 63 |
| Pair | sum of the highest pair |
| Three alike (Drill) | sum of the three |
| Full house | sum of all five (3 + 2 alike) |
| Small straight (1–5) | 15 |
| Large straight (2–6) | 20 |
| Poker (five alike) | 50 |
| Chance | sum of all five |

Four alike counts as a pair or three alike; five alike also counts as full house *(builder's call)*. The sheet shows
the score each empty row would get for the current dice before the player picks.

**Modes:** Solo (13 turns, sheet total is the score) or vs AI (two sheets, turns alternate, higher total wins, equal
is a draw). The AI uses the kit `DuelDifficulty`: hard does an expected-value search over holds, easy picks greedily
with mistakes *(builder's call)*. The dice use a seeded RNG so saves restore exactly.

**UI:** dice show pips; an option shows the number on each die too. Held dice move to a "held" row and get a lock
label — not only a colour change. Roll button shows rolls left. Keyboard: 1–5 toggle hold, R or Space rolls, arrows
+ Enter pick a row; touch: tap. Reduced motion: no tumble animation.

**Scoring:** Solo: the sheet total (max 315: five sixes count as full house, 30). vs AI: the sheet total plus a win bonus by difficulty (100/200/300)
*(builder's call)*. `max_score` 1000.

**Demo:** the AI playing a solo sheet. **Dental mode:** teeth instead of pips, clinic palette.

## Missile defence (`missiledefense`, repo `Missile-Defense-Game`)

Names: en **Missile defence**, hu **Rakétavédelem**, de **Raketenabwehr**.

**Rules:** six cities along the ground and three launch sites (left, centre, right), each with limited interceptors per
wave. Enemy missiles fall in straight lines towards cities and sites; later waves add splitting missiles and speed.
Tapping or clicking a point fires an interceptor from the nearest site with ammo; it flies to the point and bursts,
destroying any missile inside the growing blast. A wave ends when all its missiles are gone; a destroyed city may come
back as a bonus every 10 000 points *(builder's call)*. The run ends when every city is destroyed.

**Shapes, not colours:** enemy missiles are a thin trail with a diamond head; interceptors a dashed trail with a
cross-hair target marker; bursts an outlined ring; cities a skyline silhouette; sites a dome with the ammo count as a
number. Destroyed cities become rubble with a different silhouette.

**Controls:** pointer/touch aims directly. Keyboard: arrows move a cross-hair, A/S/D (or 1/2/3) fire from a chosen
site, Space fires from the nearest. P pauses. The canvas scales to the screen; on a phone the play field fills the
width and the thumb does not cover the ground row *(builder's call: the cross-hair aims slightly above the touch
point)*.

**Scoring:** points per missile destroyed (more for splitters), end-of-wave bonus per surviving city and unused
interceptor, a wave multiplier capped at ×6 *(builder's call)*. `max_score` 999999 (endless, like Invaders).

**Demo:** an autopilot aiming at the lowest missiles. **Dental mode:** bacteria drop onto teeth; interceptors are
toothbrush bursts; clinic palette.

## Portal integration (v3.5.0)

Registry entries (names above), icons, `games.ts`, `max_score` entries (`mill` 1500, `dicepoker` 1000,
`missiledefense` 999999) in `_config.example.php` and handed to Zoltán for the live config, README family tables in
all 24 repos, CHANGELOG, thumbnails for the dulzoltan.hu/fejlesztes/arcade showcase cards (website repo
`/Users/Zoli/Sites/Personal-DulZoltan`, `site/public/assets/arcade/<id>.jpg`, shot like the existing ones) committed
with today's date but **not pushed**, leaving the unrelated `logo.png` change alone. Deploy zip in `arcade-deploy/`,
mobile smoke test over all 24 games, pushing to GitHub every repo that got commits (the three new public repos under
ZoliQua with topics like the others, the portal, the 21 existing game repos), then confirming CI is green in each.
Uploading to the cPanel host is **out of scope**. Saecula-Strategy-Game is not part of the arcade and is never touched.

## Left to the builder

AI evaluation and search budgets, Dice poker AI hold strategy, Missile defence wave tables, speeds and blast sizes,
exact score formulas within the caps, artwork within the shape rule, commit granularity within the date rule.
