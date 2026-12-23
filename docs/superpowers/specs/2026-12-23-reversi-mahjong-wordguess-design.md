# Three new games: Reversi, Mahjong solitaire, Word guess — design

Status: approved (Zoltán Dul, 2026-12-18). Games chosen by Zoltán; Word guess option **A** (word lists follow the
UI language, Hungarian digraphs are one letter) chosen by Zoltán. Choices marked *(builder's call)* were not asked.

## Intent

Grow the arcade from 18 to 21 games and fill three genres it does not have yet: a quick strategy board game
(Reversi), a tile-matching game (Mahjong solitaire) and the first word game (Word guess). Each must feel like every
other arcade game: same shell, scoring, autosave, languages, dental mode and mobile behaviour, playable standalone and
inside the portal. The other candidates are kept in `docs/GAME-IDEAS.md`.

**Goals:** feature parity with the v3.3.2 games; three new GitHub repos under ZoliQua; portal release v3.4.0.
**Non-goals:** online multiplayer, a daily shared word, layout or word editors, new kit features beyond what these
games need. **Anti-goals:** information carried by colour alone (Zoltán is colour-blind); a Mahjong deal that cannot
be solved; a word answer that is obscure, offensive, a proper noun or an inflected form; a game that does not work on
an iPhone-sized screen; copying the name, art or look of a specific commercial game.

## Constraints (from the existing system)

- Contract per `docs/ADDING-A-GAME.md` and `CLAUDE.md`: standalone Vite + React 18 + TS repo, `src/arcade/` vendored
  kit (never edited), `<XxxGame embedded onGameOver onRunEnd onStatusChange />` + `<XxxDemo active />`, scoring only
  via `useArcadeRun`, saves via `useSessionAutosave`/`useRestoredSession`, hotkeys behind `shouldIgnoreKey`.
- Everything the v3.3.2 games have: en/hu/de i18n (kit `arcade.lang`), dental mode (kit `arcade.dental`), Rules
  dialog, Finish early, touch controls, full screen, README.md/.hu.md/.de.md, community files from
  `scripts/repo-docs.mjs`, Vitest suites incl. the standard `dental/finish/i18n/rules/touch` tests and a
  `regressions.test.tsx` for the overlay Space/Enter rule (cards take Space/Enter from board controls and
  click-focused setup controls, as fixed in v3.3.1–3.3.2), `npm run check` green, `scripts/mobile-smoke.mjs` passing.
- Portal: registry entry, `--game-<id>` colour, icon, `games.ts`, `max_score` in `_config.example.php` (live
  `_config.php` handed to Zoltán), README family tables in all 21 repos, thumbnails, deploy zip, CHANGELOG.
- Commits as Zoltán Dul only, no AI attribution, Conventional Commits.
- Licence: the repos are MIT. Any third-party data (word lists) must be under a licence that allows shipping it in an
  MIT project, kept in its own file with its notice, and named in the README.

## Dates (Zoltán's rule, continued)

At most **6 commits per day per repo**, monotonic, from where the arcade left off: the portal's last commit is
2026-12-22, so this work starts **2026-12-23** and continues day by day as long as it runs. As in v3.3.0
*(builder's call)*: counting is per repo; order is Reversi → Mahjong → Word guess → portal v3.4.0, in series; the
kit/registry change for the three ids goes into the monorepo first (on 2026-12-23), and its kit-sync commits in the
18 existing repos carry the date of the day they are made.

## Approaches

1. **Three standalone repos, like every other game (chosen).** Copy the Sudoku/Checkers skeleton, write each engine,
   mirror into `apps/<id>`. Matches the sync/docs scripts and Zoltán's standing rule.
2. Word guess as a shared "word games" repo for a later Hangman. Rejected: Hangman is only an idea; one repo per game
   is the rule. Word lists are plain data files Hangman can copy later.
3. Build in the monorepo first, extract later. Breaks the "repo first, then mirror" flow the scripts expect.

## Reversi (`reversi`, repo `Reversi-Game`)

Hungarian name **Reversi (Fordítós)**, German **Reversi**.

**Rules:** standard 8×8, four discs in the centre, dark moves first; a move must flip at least one line; a player with
no legal move passes (announced on screen); the game ends when neither can move; more discs wins, equal is a draw.

**Opponents:** vs AI with the kit `DuelDifficulty` easy/medium/hard — α-β search with a positional + mobility +
corner/stability evaluation, deeper on hard and an exact endgame solve on the last moves *(builder's call)*; easy
makes deliberate mistakes. Or two players on one device. Player picks colour; Undo against the AI only on easy (as in
Dáma) *(builder's call)*.

**UI:** legal moves marked by a dot, the last move by a corner marker, flipped discs animate (reduced-motion: none).
Light discs solid, dark discs with a ring pattern (as in Dáma), so the sides differ by pattern, not only by shade.
Disc counts in the stat panel with the side's pattern icon. Keyboard: arrows + Space/Enter; touch: tap.

**Scoring:** kit duel scoring (as Dáma/Connect Four): win vs AI by difficulty, bonus by disc margin; two-player games
do not score. `max_score` 1500.

**Demo:** AI vs AI. **Dental mode:** healthy teeth vs decayed teeth flipping, board in the clinic palette.

## Mahjong solitaire (`mahjong`, repo `Mahjong-Solitaire-Game`)

Hungarian name **Mahjong pasziánsz**, German **Mahjong-Solitär**.

**Rules:** remove the board by matching pairs of identical free tiles. A tile is free if no tile lies on it and its
left or right side is open. Flowers match any flower, seasons match any season.

**Tile set (own artwork, builder's call):** the standard 144-tile composition — three suits × ranks 1–9 × 4, four
winds × 4, three dragons × 4, four flowers, four seasons — drawn as **our own** symbols, not traditional Chinese
characters. Every face carries a printed rank or letter **and** a shape: each suit has its own pip shape (e.g. circle,
bar, star) as well as its own tint, winds show a compass letter localised per language, dragons and the
flower/season groups have distinct glyphs. No two faces may differ only by colour; a test checks that each face has a
unique (shape, label) pair.

**Layouts *(builder's call)*:** at least five, of which two are small (≤ 72 tiles) so a phone in portrait gets
readable tiles; the classic 144-tile pyramid-turtle shape is one of them. Each layout is chosen in the setup screen,
with the best score shown.

**Solvable deals:** tiles are dealt by reverse play (repeatedly placing a pair on two positions that would be free),
so every deal has at least one solution; tests verify it over many seeds.

**Aids:** select highlight by outline and lift (not colour alone), free tiles can be shown on request, Hint (costs
points), Undo, Shuffle when stuck (costs points; remaining tiles are redealt solvably). "No more moves" is detected and
offers Shuffle or the end of the run.

**Runs and saves:** one run = one layout. The game in progress is saved and resumed through the kit session.
**Scoring:** points per pair, a time bonus against the layout's par, minus hints and shuffles; a full clear earns a
clear bonus; Finish early keeps the points of the pairs removed. `max_score` 3000.

**Demo:** the autopilot removing pairs. **Dental mode:** faces drawn with dental motifs (tooth types, instruments) on
the same (shape, label) rule, clinic palette.

## Word guess (`wordguess`, repo `Word-Guess-Game`)

Hungarian name **Szókitaláló**, German **Worträtsel**. A generic five-letter word-guessing game in the arcade's own
look; it must not use any commercial game's name, art or layout signature.

**Rules:** guess a hidden five-letter word in six tries. After each guess every letter is marked as *right place*,
*in the word elsewhere* or *not in the word* (repeated letters counted as usual: a letter is marked "elsewhere" only
as often as it still occurs unmatched). Guesses must be words from the accepted list; an invalid guess is refused
with a message and a shake (reduced-motion: no shake), and costs no try.

**Marks (colour-blind rule):** the three states differ by shape and symbol, not only colour — e.g. right place: filled
tile with a ✓ mark; elsewhere: outlined tile with a dot/arrow mark; not in word: dimmed with a ✕ mark. The on-screen
keyboard shows the same marks on its keys. Screen readers get the state in words.

**Languages (Zoltán's option A):** the word list follows the UI language (en / hu / de); switching language mid-round
asks to start a new round.
- **Hungarian:** letters are the Hungarian alphabet's units: `cs, dz, dzs, gy, ly, ny, sz, ty, zs` count as **one
  letter** and have their own keys; long vowels (`á é í ó ő ú ű`, plus `ö ü`) are their own letters. Words are stored
  as letter arrays, so "asztal" is a-sz-t-a-l (five letters). Physical keyboard: typing `s` after `c` merges into `cs`
  (and so on, `d`+`z`+`s` → `dzs`); Backspace removes a whole unit. Words that need a split reading (e.g. a `c` and an
  `s` that are two letters) are excluded from both lists *(builder's call)*, so the merge is never wrong.
- **English:** 26 letters. **German:** 26 letters plus `ä ö ü`, and `ß` as its own letter *(builder's call)*.
- **Two lists per language:** *answers* — hand-curated common words (base forms, no proper nouns, no offensive or
  obscure words), at least 500 per language; *accepted guesses* — a much larger list drawn from an openly licensed
  dictionary source (see Constraints), filtered to five letters in that language's letter units. If no suitable
  licensed source exists for a language, that language's accepted list is a hand-curated list of at least 3000 words
  *(builder's call)*. Both lists are plain data files with their source and licence noted.
- **Dental mode:** answers come from a separate dental word list per language (tooth, crown, floss… in five letters;
  at least 40 per language); guesses are still checked against the full accepted list plus the dental list.

**Runs and saves *(builder's call)*:** unlimited rounds, no daily word. One run is a streak: solve a word, the next
one follows; the run ends when a word is not found in six tries (the answer is shown) or on Finish early. No answer
repeats within a run (seeded shuffle). The round and streak in progress are saved and resumed through the kit
session.

**Options *(builder's call)*:** hard mode (revealed hints must be reused) for a score bonus. Keyboard: letters,
Backspace, Enter; touch: on-screen keyboard sized for a phone.

**Scoring:** points per solved word by tries left, a streak multiplier that grows per solved word but is **capped
(at most ×3)**, hard-mode bonus. `max_score` 5000 is the server's sanity cap: the formula is tuned so a very long
streak (about 25 words) reaches it, and the game itself clamps the run total to 5000 so a legitimate run is never
refused by the server *(builder's call)*.

**Demo:** the autopilot playing rounds with a simple elimination strategy. Its words come from the answers list.

## Portal integration (v3.4.0)

Registry entries (names above), icons, `games.ts`, `max_score` entries (`reversi` 1500, `mahjong` 3000, `wordguess`
5000) in `_config.example.php` and handed to Zoltán for the live config, README family tables in all 21 repos,
CHANGELOG, thumbnails for the dulzoltan.hu/fejlesztes/arcade showcase cards (website repo,
`site/public/assets/arcade/<id>.jpg`, shot like the existing ones) committed but **not pushed** (the earlier site
commit 55f6414 is still unpushed), deploy zip in `arcade-deploy/`, mobile smoke test over all 21 games, pushing to GitHub **every repo that got commits** — the three new public
repos under ZoliQua (with topics, like the others), the portal, and the 18 existing game repos with their kit-sync
and README family-table commits — then confirming CI is green in each *(builder's call, as in v3.3.0–3.3.2)*. Each
existing repo's own `npm run check` runs before its kit-sync commit; a failure there is fixed before moving on. Uploading to the cPanel host is
**out of scope**: the zip, thumbnails and `max_score` lines are handed to Zoltán.

## Left to the builder

AI evaluation and search depth, the actual Mahjong layouts, pars and artwork within the shape+label rule, the word
lists within the rules above (and the licensed sources), exact score formulas within the caps, commit granularity
within the date rule.
