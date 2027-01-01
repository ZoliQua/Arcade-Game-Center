# Changelog

All notable changes to Arcade-Game-Center. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
versioning: [SemVer](https://semver.org/).

## [3.5.0] — 2027-01-01

### Added
- **Mill**, **Dice poker** and **Missile defence** join the arcade (twenty-four games), each from its own standalone repo
  (v1.0.0) ([Mill-Game](https://github.com/ZoliQua/Mill-Game),
  [Dice-Poker-Game](https://github.com/ZoliQua/Dice-Poker-Game),
  [Missile-Defense-Game](https://github.com/ZoliQua/Missile-Defense-Game)) mirrored into `apps/mill`, `apps/dicepoker` and
  `apps/missiledefense`:
  - Mill („Malom”, „Mühle”): nine men's morris on 24 points — place, slide and fly, mills take a piece, repetition and
    fifty-move draws, three AI levels (the medium and hard ones use no randomness) or a friend; undo on easy.
  - Dice poker („Kockapóker”, „Würfelpoker”): five dice, up to three rolls a turn, a 13-row score sheet with the upper
    bonus, alone or against three AI levels; held dice are marked by position and a „Held” tag as well as colour.
  - Missile defence („Rakétavédelem”, „Raketenabwehr”): a canvas field with three launch sites and six cities, interceptors
    that burst where you aim, endless faster waves with splitting missiles and a growing multiplier.
- Kit registry entries and `--game-*` accent tokens (added on 2026-12-29), the new `Dice` genre tag („Kocka”, „Würfel”);
  sidebar / card icons `IconMill` (three nested squares with a mill of three dots), `IconDicepoker` (two dice with pips) and
  `IconMissiledefense` (a dashed trail and a burst ring), outlines only so they fit both themes.
- `arcade-api`: `max_score` caps for `mill` (1,500), `dicepoker` (1,000) and `missiledefense` (999,999).
- `scripts/mobile-smoke.mjs` covers the three new games (tap an empty point, tap Roll, tap the sky): 24 games.

### Changed
- Landing headline „Huszonnégy klasszikus egy helyen.” / "Twenty-four classics, one home." / „Vierundzwanzig Klassiker unter
  einem Dach.”; package and page descriptions list all twenty-four games. Portal version 3.5.
- The twenty-one existing games are mirrored at their patch releases (vendored kit with the three new registry entries and the
  Dice tag, family table with twenty-four games): Tetris 1.3.4, Snake 2.3.4, 2048 1.3.4, Pac-Man 1.3.4, Gomoku 2.3.4,
  Tic-Tac-Toe 2.3.4, Breakout 1.2.4, Space Invaders 1.2.4, Connect Four 1.2.6, Nut Sort 1.2.6, Texas Hold'em 1.2.6,
  Minesweeper 1.1.6, Solitaire 1.1.6, Ulti 1.1.4, Snapszer 1.0.4, Checkers 1.0.5, Sudoku 1.0.5, Nonogram 1.0.5, Reversi 1.0.2,
  Mahjong solitaire 1.0.2, Word guess 1.0.2.
- `scripts/sync-games.mjs`: the three new ids are no longer pending; every registered game needs its sibling repo.

### Fixed
- Mill: a restored game with the AI's removal pending picks the piece in an effect, not during render, so pressing Resume
  no longer stalls for about 400 ms; the dashed ring still marks the piece that is taken.
- Missile defence: on a phone in landscape (844 × 390) the field sits beside the title, stats and sidebar, so the whole
  field with the ground row fits the screen (the field's width floor is 200 px, was 260); a tap below the aim line with no
  ammo left says „No ammo”, not „Too low”.

## [3.4.1] — 2026-12-28

### Fixed
- Kit: on phones (up to 640 px) a long stat label wraps to two lines and its column widens to fit it, instead of being cut
  off with an ellipsis; the German “best” label is „Rekord” („Bestwert” was cut off at 375 px). Before, 24 labels were cut
  off at 375 px across the 21 games in English, Hungarian and German (e.g. BESTWERT, LEGNAGYOBB LAP, SEGÍTSÉGEK, MISTAKES);
  now none. Vendored into every game.
- Enter now confirms a „Start over?” / new-puzzle / switch card that was opened with the keyboard from a setup or New
  button (the focused button stayed active and kept the key, so Enter only clicked it again): the buttons are locked while
  the card waits and a disabled button passes the key on to the card. Checkers, Reversi, Sudoku, Minesweeper, Nonogram,
  Solitaire, Texas Hold'em (New tournament), Ulti (New session) and Word guess (hard-mode checkbox); Mahjong solitaire
  already had it in 1.0.1.
- Reversi 1.0.1: a timed-out hard-AI endgame solve no longer corrupts the search board and the fallback keeps to the time
  budget; the game-over status shows the result at once; two-player games are recorded from dark's side; German and
  Hungarian wording; screen readers hear the side names with the disc counts; stat labels fit at 375 px; the result is
  announced once (by the result card; the line under the board is no longer a live region for it).
- Mahjong solitaire 1.0.1: a picked hint tile shows its selection and the focus ring; a shuffle that lowers the top layer no
  longer leaves a tile floating; the score texts state the real maximum (20 points per tile); the „Moves” stat is „Open
  pairs” and the German best label „Rekord”; the felt runs edge to edge on phones; saves with mismatched tile ids are
  rejected; wording fixes; the „Start over?” card takes the focus when the (locked) layout or New game button opens it and
  gives it back on Cancel; the German result texts say „Rekord” as the stat does.
- Word guess 1.0.1: a per-language blocklist keeps offensive words out of the lists and the demo; the demo guesses only
  answers and dental words; German ß is shown as ẞ; the language card's „Start new” asks first; the autosave stores the
  current score; language names in the UI language; a save whose answer is no longer accepted is discarded; „Fogas mód”
  everywhere; shorter German and Hungarian stat labels (de Punkte / Beste / Serie / Tipp, hu Pont / Csúcs / Széria / Próba),
  and the READMEs list them.
- 2048 1.3.3: the Hungarian max-tile label is „Max. lap”, so the phone stat strip fits at 320 px; German texts say „Rekord”.
- Gomoku 2.3.3: on phones the Streak value is the short „0 ★0” instead of a cut-off „0 · best 0” (screen readers keep the
  full wording); German texts say „Rekord”.
- Portal: the Mahjong icon is drawn with outlines only, so it fits both themes.

### Changed
- Every game is mirrored at its new patch release (vendored kit): Tetris 1.3.3, Snake 2.3.3, 2048 1.3.3, Pac-Man 1.3.3,
  Gomoku 2.3.3, Tic-Tac-Toe 2.3.3, Breakout 1.2.3, Space Invaders 1.2.3, Connect Four 1.2.5, Nut Sort 1.2.5, Texas Hold'em
  1.2.5, Minesweeper 1.1.5, Solitaire 1.1.5, Ulti 1.1.3, Snapszer 1.0.3, Checkers 1.0.4, Sudoku 1.0.4, Nonogram 1.0.4,
  Reversi 1.0.1, Mahjong solitaire 1.0.1, Word guess 1.0.1.

## [3.4.0] — 2026-12-26

### Added
- **Reversi**, **Mahjong solitaire** and **Word guess** join the arcade (twenty-one games), each from its own standalone repo
  (v1.0.0) ([Reversi-Game](https://github.com/ZoliQua/Reversi-Game),
  [Mahjong-Solitaire-Game](https://github.com/ZoliQua/Mahjong-Solitaire-Game),
  [Word-Guess-Game](https://github.com/ZoliQua/Word-Guess-Game)) mirrored into `apps/reversi`, `apps/mahjong` and
  `apps/wordguess`:
  - Reversi: an 8×8 board, a pass when a side has no legal move, the game ends the moment neither side
    can move, three α-β AI levels with an endgame solver on hard or a friend on the same device; undo on easy.
  - Mahjong solitaire („Mahjong pasziánsz”, „Mahjong-Solitär”): 144 tiles in five layouts, every deal solvable, hints, undo and
    a shuffle that never leaves a dead board; a best score per layout.
  - Word guess („Szókitaláló”, „Worträtsel”): a five-letter word in six tries in English, Hungarian or German, repeated letters
    marked exactly, Hungarian digraphs (`cs`, `sz`, `dzs` …) as one letter, a normal and a dental word set, streak scoring.
- Kit registry entries and `--game-*` accent tokens (added on 2026-12-23), the new `Word` genre tag („Szójáték”, „Wortspiel”);
  sidebar / card icons `IconReversi` (two discs, one ringed), `IconMahjong` (stacked tiles with a numeral) and `IconWordguess`
  (a row of letter tiles with a tick).
- `arcade-api`: `max_score` caps for `reversi` (1,500), `mahjong` (3,000) and `wordguess` (5,000).
- `scripts/mobile-smoke.mjs` covers the three new games (tap a legal square, tap a free tile, tap a letter key): 21 games.

### Changed
- Landing headline „Huszonegy klasszikus egy helyen.” / "Twenty-one classics, one home." / „Einundzwanzig Klassiker unter einem
  Dach.”; package and page descriptions list all twenty-one games. Portal version 3.4.
- The eighteen existing games are mirrored at their patch releases (vendored kit with the three new registry entries, family
  table with twenty-one games): Tetris 1.3.2, Snake 2.3.2, 2048 1.3.2, Pac-Man 1.3.2, Gomoku 2.3.2, Tic-Tac-Toe 2.3.2,
  Breakout 1.2.2, Space Invaders 1.2.2, Connect Four 1.2.4, Nut Sort 1.2.4, Texas Hold'em 1.2.4, Minesweeper 1.1.4,
  Solitaire 1.1.4, Ulti 1.1.2, Snapszer 1.0.2, Checkers 1.0.3, Sudoku 1.0.3, Nonogram 1.0.3.
- `scripts/sync-games.mjs`: the three new ids are no longer pending; every registered game needs its sibling repo.
- The portal's type declarations know `*?raw` imports (Word guess loads its word lists as raw text).

## [3.3.2] — 2026-12-22

### Fixed
Mirrored from Nonogram-Game, Sudoku-Game and Checkers-Game 1.0.2, Minesweeper-Game 1.1.3, Connect-Four-Game 1.2.3,
Nut-Sort-Game 1.2.3, Solitaire-Game 1.1.3 and Texas-Holdem-Game 1.2.3:
- Keyboard-only play (Checkers, Sudoku, Connect Four, Nut Sort, Solitaire): with keyboard focus on a board control (a
  square, cell, column, bolt or pile) the card's shortcut works while a card is shown (Space after P resumes, Enter on the
  restart confirm, Next level); the locked board used to swallow the key. Setup buttons reached with the keyboard keep it.
- All eight games: a button that already had keyboard focus and is then clicked counts as clicked, so the card takes
  Space / Enter.
- Nonogram: the board and the side panel stand side by side only from a 900 px wide game, so the cells no longer shrink as
  the window widens (portal 700 – 1180 px); the picture picker has no scroll box of its own (the 20 × 20 group was hidden
  without a scrollbar); a lost pointerup no longer freezes the board (a new primary press drops the stale stroke).
- Sudoku: with *Check mistakes* off no digit button is disabled (it told that the ninth copy was right); with the check on
  a digit is disabled once all nine copies are right, never in notes mode.

## [3.3.1] — 2026-12-21

### Fixed
Mirrored from Nonogram-Game, Sudoku-Game and Checkers-Game 1.0.1:
- Nonogram: a held left mouse button keeps the fill tool (long press to cross is touch and pen only; right click crosses);
  a stroke belongs to one pointer, so a second finger can neither replace nor commit it; focusing a cell with Tab selects
  it; the board is sized from its own column and the side panel moves under it when the game is narrower than 640 px, so
  15×15 and 20×20 pictures no longer scroll sideways beside the panel (in the portal up to about 1100 px wide) and a 20×20 picture with the widest clues fits a 375 px phone at 14 px cells; New game / Play
  again on a resumed picture of the other set keeps that picture.
- Sudoku: a digit button is disabled only when all nine copies are right (a wrong ninth copy no longer locks it), and never
  in notes mode.
- Checkers, Sudoku and Nonogram: the overlay shortcuts (Start / Play again with Space, the confirm card with Enter) work
  after a mouse click on a setup button or the board; a control reached with the keyboard still answers the key itself.
- The same overlay-shortcut fix in the five older games whose key handler left Space / Enter to a focused button:
  Minesweeper 1.1.2, Connect Four 1.2.2, Nut Sort 1.2.2 (the level card's Next level after the last bolt was clicked),
  Solitaire 1.1.2 and Texas Hold'em 1.2.2. Mirrored from their repos.

### Changed
- `package-lock.json` lists the workspace versions the apps already carry (the 3.3.0 patch mirrors of the older games).

## [3.3.0] — 2026-12-19

### Added
- **Checkers**, **Sudoku** and **Nonogram** join the arcade (eighteen games), each from its own standalone repo (v1.0.0)
  ([Checkers-Game](https://github.com/ZoliQua/Checkers-Game), [Sudoku-Game](https://github.com/ZoliQua/Sudoku-Game),
  [Nonogram-Game](https://github.com/ZoliQua/Nonogram-Game)) mirrored into `apps/dama`, `apps/sudoku` and `apps/nonogram`:
  - Checkers („Dáma”, „Dame”): Hungarian 8×8 and International 10×10 draughts with mandatory captures, flying kings and the
    maximum-capture rule on 10×10, against an α-β AI at three levels or a friend on the same device.
  - Sudoku („Szudoku”): puzzles generated in the browser with a unique solution, graded Easy / Medium / Hard / Expert by the
    techniques a human needs, with pencil marks, auto-removed notes, undo, an optional mistake check and hints.
  - Nonogram („Nonogramm”): picture puzzles in 10×10, 15×15 and 20×20, a normal and a dental picture set, every one
    line-solvable with a unique solution; fill and cross by tap or drag, undo, hints, solved pictures ticked in the picker.
- Kit registry entries and `--game-*` accent tokens (added on 2026-12-16); sidebar / card icons `IconDama` (a crowned piece),
  `IconSudoku` (a 3 × 3 box with a digit) and `IconNonogram` (a grid with clue bars).
- `arcade-api`: `max_score` caps for `dama` (1,500), `sudoku` (4,000) and `nonogram` (3,000).
- `scripts/mobile-smoke.mjs` covers the three new games (move a man, enter a digit, fill a cell): 18 games.

### Changed
- Landing headline „Tizennyolc klasszikus egy helyen.” / "Eighteen classics, one home." / „Achtzehn Klassiker unter einem
  Dach.”; package and page descriptions list all eighteen games. Portal version 3.3.
- The fifteen existing games are mirrored at their patch releases (vendored kit with the three new registry entries, family
  table with eighteen games): Tetris 1.3.1, Snake 2.3.1, 2048 1.3.1, Pac-Man 1.3.1, Gomoku 2.3.1, Tic-Tac-Toe 2.3.1,
  Breakout 1.2.1, Space Invaders 1.2.1, Connect Four 1.2.1, Nut Sort 1.2.1, Texas Hold'em 1.2.1, Minesweeper 1.1.1,
  Solitaire 1.1.1, Ulti 1.1.1, Snapszer 1.0.1.
- `scripts/sync-games.mjs`: the three new ids are no longer pending; every registered game needs its sibling repo.

### Fixed
- Nonogram's landing-page demo lays its board out in rows (it showed a single column of clues) and fits the card, mirrored
  from Nonogram-Game.
- Sudoku keeps an in-progress save holding a wrong digit that clashes with another (it was discarded on reload); Sudoku and
  Nonogram charge a mistake for every wrong entry already on the grid when *Check mistakes* is switched on mid-run;
  Ctrl/Cmd+Z in an editable element is left alone; Checkers' Up / Down focus no longer drifts sideways. Mirrored from
  Sudoku-Game, Nonogram-Game and Checkers-Game.

## [3.2.0] — 2026-11-14

### Added
- **Snapszer** („Snapszer”, "Snapszer", „Schnapsen”) joins the arcade (fifteen games), from its own standalone repo
  [Snapszer-Game](https://github.com/ZoliQua/Snapszer-Game) (v1.0.0) mirrored into `apps/snapszer`: the Hungarian race to 66
  for two players against Gazsi or three players against Gazsi and Rozi, on the shared Hungarian (Tell) deck, with the
  turned-up trump, exchange and closing, 20 / 40, „Elég!”, snapszer and kontra, and a seven-unit match („rádli”).
  It replaces the temporary "coming soon" placeholder.
- **Rules in every game**: a „Szabályok” / "Rules" / „Regeln” button opens an in-page dialog with the goal, how to play,
  the rules, the scoring (numbers computed from each game's own constants), dental mode and, on touch screens, „Mobilon” /
  "On mobile" / „Auf dem Handy”.
- **Finish early in every game**: „Befejezés” / "Finish" / „Beenden” with an in-page confirmation ranks the score reached so
  far, even 0 (the portal now submits finished 0-point runs). Ulti and Snapszer allow it between deals only; Hold'em and Ulti need a
  minimum number of completed hands / deals for a non-zero score.
- **Touch and full screen in every game**: swipes, taps, long presses and on-screen pads from the kit (`useSwipe`,
  `useLongPress`, `TouchPad`, `TouchHelp`), no page scroll while a finger is on a board, thumb-sized targets, and a
  full-screen button (`useImmersive`): the element Fullscreen API where it exists, a safe-area-aware CSS immersive mode on
  iPhone, during which the portal hides its sidebar and header.
- **Shared Hungarian deck** in the kit (moved from Ulti, closer to the real Tell deck, double-headed figures), used by Ulti and Snapszer.
- **Portal**: collapsible game list in the sidebar, a mobile drawer (menu button below 900 px), the new Zoltan's Arcade logo,
  favicons, home-screen icons and a web app manifest.
- `scripts/mobile-smoke.mjs`: a headless iPhone 13 smoke run (390 × 844, touch, DPR 3, no element Fullscreen API) of every
  game in the built portal — start, first touch action, Rules („Mobilon”), full screen on and off, no horizontal page scroll;
  one line per game, not part of CI. `playwright-core` 1.58.2 is a dev dependency for it.
- `arcade-api`: `max_score` cap for `snapszer` (5,000: unit lead × 100 plus 500 for the win, times the difficulty factor, capped).
- `README.de.md` and `README.hu.md`: the README in German and Hungarian, with a language line under the title.

### Changed
- Landing headline „Tizenöt klasszikus egy helyen.” / "Fifteen classics, one home." / „Fünfzehn Klassiker unter einem Dach.”;
  package and page descriptions list all fifteen games. Portal version 3.2.
- All fourteen existing games mirrored at their new releases: Tetris 1.3.0, Snake 2.3.0, 2048 1.3.0, Pac-Man 1.3.0,
  Gomoku 2.3.0, Tic-Tac-Toe 2.3.0, Breakout 1.2.0, Space Invaders 1.2.0, Connect Four 1.2.0, Nut Sort 1.2.0,
  Texas Hold'em 1.2.0, Minesweeper 1.1.0, Solitaire 1.1.0, Ulti 1.1.0.
- `scripts/sync-games.mjs`: no game is pending any more; every registered game needs its sibling repo.
- Monorepo test setup: the `PointerEvent` polyfill carries `pointerType` (as the game repos' own polyfills do, so touch
  taps are not read as mouse clicks), `window.scrollTo` is stubbed for jsdom, and each `apps/<id>` test file runs with
  that app folder as the working directory, like `npm test` in the standalone repo.

### Removed
- The temporary Snapszer placeholder (`SnapszerPlaceholder.tsx`, its "coming soon" strings and styles).

### Fixed
- Kit on touch screens: the header controls (icon buttons, language menu, dental toggle, top-bar buttons) are 44 px
  targets under `(pointer: coarse)` (desktop keeps 34 px), and key hints (`<kbd>`) are hidden in buttons and in the
  `GameOverlay` actions, so phones no longer show „Enter”, „Esc” or letter keys.
- Texas Hold'em: the action bar fits 360–390 px phones in every language (shrinkable grid tracks, wrapping labels), and
  Finish in the middle of a hand forfeits the chips you already put in the pot (the others' bets still count), so it is
  no escape from a losing hand; rules text and README updated.
- `scripts/mobile-smoke.mjs` taps the start button inside the overlay card by its word alone (it no longer has a key hint on touch).

## [3.1.0] — 2026-11-14

### Added
- **Minesweeper**, **Solitaire** and **Ulti** join the arcade (fourteen games), each from its own standalone repo
  ([Minesweeper-Game](https://github.com/ZoliQua/Minesweeper-Game), [Solitaire-Game](https://github.com/ZoliQua/Solitaire-Game),
  [Ulti-Game](https://github.com/ZoliQua/Ulti-Game)) mirrored into `apps/minesweeper`, `apps/solitaire` and `apps/ulti`:
  - Minesweeper („Aknakereső”): classic, hexagonal and time-attack boards, a safe first click, numbers drawn as digits (colour only a bonus).
  - Solitaire („Pasziánsz”, „Solitär”): Klondike (draw 1 / 3), Spider (1 / 2 / 4 suits) and FreeCell with hints, undo,
    safe auto-moves and auto-complete.
  - Ulti: the Hungarian three-player card game against two bots, with bidding, the talon, the classic contracts, Kontra
    and Hungarian scoring, on our own vector redraw of the 1835 Schneider Tell deck.
- Kit registry entries, `--game-*` accent tokens and a shared playing-card component; sidebar / card icons.
- `arcade-api`: `max_score` caps for `minesweeper` (12,000: classic tops out at 6,000, time attack is capped at 12,000), `solitaire` (4,000) and `ulti` (30,000).

### Changed
- Landing headline „Fourteen classics, one home.” (hu / de alike); package and page descriptions list all fourteen games.
- The monorepo test setup polyfills `PointerEvent` for jsdom, as the Solitaire repo does, so drag tests run here too.
- `scripts/sync-games.mjs`: the three new ids are no longer pending; every registered game needs its sibling repo.

## [3.0.0] — 2026-11-09

### Added
- **Dental mode** in the portal and all eleven games: a shared `arcade.dental` preference („Fogas mód” / "Dental mode" /
  „Zahnmodus”), off by default, switched in the portal settings or any game's settings, or by `?dental=1|0`. Presentation
  only; shapes differ, never colour alone.
- **Languages**: English, Hungarian and German in the portal and all eleven games (shared `arcade.lang`, top-bar switch),
  `<html lang>` and document titles follow the language, numbers use the locale's grouping.
- **URL hand-off**: `?lang=en|hu|de&dental=1|0` (also inside the hash route) sets and saves the language and dental
  mode, so links from dulzoltan.hu arrive in the visitor's language.
- **Google Tag Manager** (container `GTM-MTSQ5JGF`, shared with dulzoltan.hu) and `arcade_page_view` virtual page views
  on every route change.

### Changed
- **Domain move**: the arcade lives at `https://dulzoltan.hu/arcade/`; every README, package description and doc link
  in all repositories was updated. See `docs/DEPLOY.md`, "Moving to dulzoltan.hu (v3)". Browser data is not migrated; the
  server-side leaderboard is kept.
- All eleven games translated and released as minor versions with the new kit.

## [2.3.0] — 2026-11-04

### Added
- **Texas Hold'em** joins the arcade (eleven games), from its own standalone repo
  ([Texas-Holdem-Game](https://github.com/ZoliQua/Texas-Holdem-Game)) mirrored into `apps/holdem`: no-limit sit & go
  heads-up or 6-max, 20/30/45/60-minute blind structures calibrated by simulation, three difficulty pools of five
  characters each with their own style, figure and readable tells, scoring by table difficulty × finishing place,
  neon / classic / luxe tables, a four-colour or grey deck, a hand log, a bots-only demo table, autosave & resume.
- Kit registry entry and `--game-holdem` accent token (dark & light); sidebar / card icon.
- `arcade-api`: `max_score` cap for `holdem` (5,000).
- `scripts/repo-docs.mjs`: per-repo `logicDir` for the CONTRIBUTING guide (Hold'em keeps its rules in `src/engine/`).

## [2.2.0] — 2026-11-01

### Added
- **Nut Sort** joins the arcade (ten games), from its own standalone repo
  ([Nut-Sort-Game](https://github.com/ZoliQua/Nut-Sort-Game)) mirrored into `apps/nutsort`: 20 fixed levels with a
  proven minimum number of moves, scoring by moves against par, undo and restart that cost points, neon and glass looks,
  colour-blind shape coding (every nut type has its own width and notch count), a live demo replaying optimal solutions,
  autosave & resume and the shared stats.
- Kit registry entry and `--game-nutsort` accent token (dark & light); sidebar / card icon.
- `arcade-api`: `max_score` cap for `nutsort` (10,800).
- Design specs and implementation plans under `docs/superpowers/` (Nut Sort, and the upcoming Texas Hold'em).

## [2.1.1] — 2026-10-29

### Fixed
- Leaderboard showed "No scores yet — be the first." when the API failed; `fetchLeaderboard` /
  `fetchAllLeaderboards` now throw on HTTP or payload errors and the page shows "Could not reach leaderboard
  server" / "Unavailable." instead.

### Added
- `apps/portal/public/.htaccess`: `index.html` is always revalidated so a new deploy shows up immediately; hashed
  `assets/` are cached for a year (immutable).

## [2.1.0] — 2026-10-29

### Added
- **Breakout**, **Space Invaders** and **Connect Four** join the arcade (nine games), each from its own standalone repo
  ([Breakout-Game](https://github.com/ZoliQua/Breakout-Game), [Space-Invaders-Game](https://github.com/ZoliQua/Space-Invaders-Game),
  [Connect-Four-Game](https://github.com/ZoliQua/Connect-Four-Game)) mirrored into `apps/breakout`, `apps/invaders`,
  `apps/connect4` — with live landing-page demos, autosave & resume and the shared stats.
- Kit registry entries and `--game-breakout` / `--game-invaders` / `--game-connect4` accent tokens (dark & light);
  Connect Four scores rounds with `duelRoundScore`.
- Sidebar / card icons for the three games.
- `arcade-api`: `max_score` caps for `breakout`, `invaders` (999,999) and `connect4` (1,000).

### Changed
- Landing hero, settings copy and page description no longer hard-code the number of games.
- `scripts/sync-games.mjs` and `scripts/repo-docs.mjs` know the new repos; all game repos list the nine games.

## [2.0.0] — 2026-10-26

### Added
- **Gomoku** and **Tic-Tac-Toe** join the arcade (six games).
- `@arcade/kit`: one shared runtime for all games — unified stats & scoring (`useArcadeRun`), autosave & resume
  (`useSessionAutosave` / `useRestoredSession`), theme, run timer, `StatPanel`, `GameOverlay`, `SaveBadge`, `KeyHelp`,
  `ArcadeShell` for standalone pages and the design tokens (`arcade.css`). Vendored into each game as `src/arcade/`.
- Landing page: live attract-mode demos running each real engine; *Continue where you left off*; real totals
  (plays, total score, play time) instead of placeholder numbers; saved-run markers on cards and in the sidebar.
- Hash routing (`#/play/<id>`, `#/leaderboard`, `#/settings`), persisted sidebar state, keyboard-shortcuts dialog (`?`).
- Header status chip driven by the mounted game (status · score · run time).
- Settings: delete all saves, reset all stats (two-step confirm), shared theme.
- `scripts/sync-games.mjs` (kit vendoring, pull/push/check), `scripts/write-app-manifests.mjs`, `scripts/repo-docs.mjs`.
- Every game can run standalone from the monorepo: `npm run dev:game @arcade/<id>`.
- Vitest test suite for kit, games and portal; ESLint; `npm run check`; GitHub Actions CI.
- README, docs (deploy, adding a game), Code of Conduct, Contributing, Contributors, Security, issue/PR templates.

### Changed
- Games are mirrored 1:1 from their standalone repos (`src/`, `index.html`, `public/`, `vite.config.ts`) instead of
  hand-adapted copies; the portal's vite plugin deduplicates the vendored kit.
- Portal UI uses the shared `arc-*` components; old duplicate `.btn`/`.panel` styles and mock mini-boards removed.
- `@arcade/ui` reads game metadata from the kit registry; tokens moved to `@arcade/kit/arcade.css`.

### Fixed
- Header status chip and the `P` key were not connected to the game (showed a fake state).
- Best scores on the sidebar/landing and the "Games played / Total score" hero were hard-coded.
- Settings → Reset did not reset Pac-Man; nickname/theme inputs and hotkeys interfered (games reacted while typing).
- Score submission dropped a run that ended with the same score as the previous one, and aborted the previous request
  when two rounds ended quickly.
- API (verified against MySQL 9.3 with `arcade-api/tests/smoke.sh`):
  - the all-games leaderboard always failed with a TypeError — PHP turns the `'2048'` key into an int under
    `strict_types`, so the portal's Leaderboard page could never load;
  - `rank` is a reserved word in MySQL ≥ 8.0.2, so every score submission ended in a SQL error (after the insert);
  - the returned `id` was always 0; rank now counts players (as the leaderboard does), not rows;
  - leaderboard timestamps show when the best score was set, not the player's latest submission;
  - `X-Forwarded-For` is no longer trusted by default (anyone could bypass the rate limit);
  - uncaught errors returned PHP stack traces; they are now logged and answered with `{"error":"server_error"}`;
  - Pac-Man cap raised from 10,000 (real multi-level scores were rejected).

### Removed
- `scripts/sync-to-upstream.sh` (replaced by `sync-games.mjs`); old migration notes moved to `docs/history/`.

## [1.1.0] — 2026-05-31
- Pac-Man integrated as the fourth game.

## [1.0.0] — 2026-04-27
- Monorepo with Tetris, Snake and 2048; portal shell; server-side leaderboard (PHP + MySQL).
