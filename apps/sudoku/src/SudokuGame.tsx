import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from 'react';
import {
  ARCADE_KEYS,
  clearSession,
  FinishButton,
  formatClock,
  formatNumber,
  FullscreenButton,
  gameName,
  GameOverlay,
  isKey,
  KeyHelp,
  readJSON,
  RulesButton,
  SaveBadge,
  shouldIgnoreKey,
  StatPanel,
  TouchHelp,
  useArcadeRun,
  useImmersive,
  useKitMessages,
  useLang,
  useMessages,
  useRestoredSession,
  useRunTimer,
  useSessionAutosave,
  writeJSON,
  type ArcadeGameProps,
  type ArcadeStatus,
  type OverlayAction,
} from './arcade';
import { DentalToggle } from './components/DentalToggle';
import { Grid } from './components/Grid';
import { noteDigits } from './components/notes';
import { NumberPad } from './components/NumberPad';
import { Setup } from './components/Setup';
import { DIFFICULTY_KEY, MESSAGES } from './i18n';
import { generate } from './logic/generator';
import { DIFFICULTIES, type Difficulty } from './logic/grid';
import { countPlaced, hasProgress, initPlay, playReducer, wrongCells, type PlayState } from './logic/play';
import { HINT_PENALTY, MAX_SCORE, MISTAKE_PENALTY, sudokuScore } from './logic/scoring';
import { fromSession, isSudokuSession, SESSION_SCHEMA, toSession, type SudokuSession } from './logic/session';
import { useRulesSections } from './rules';
import styles from './SudokuGame.module.css';

const GAME = 'sudoku' as const;
const PREF_KEY = 'sudoku.setup';
const DEFAULT_SETUP: { difficulty: Difficulty; mistakeCheck: boolean } = { difficulty: 'medium', mistakeCheck: false };
/** Lets the last digit show before the result card covers the grid. */
export const RESULT_DELAY_MS = 700;

type Phase = 'idle' | 'live' | 'paused';
type Pending = Difficulty | 'restart';

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** The only randomness: a fresh seed for each new puzzle, chosen here at the UI boundary. */
const randomSeed = (): number => Math.floor(Math.random() * 0x7fffffff);

/** The puzzle for a seed; if the live generator gives up on it, the next seed is tried. */
function makePuzzle(seed: number, difficulty: Difficulty, mistakeCheck: boolean): { seed: number; play: PlayState } {
  for (let i = 0; i < 20; i++) {
    try {
      const { puzzle, solution } = generate(seed + i, difficulty);
      return { seed: seed + i, play: initPlay(puzzle, solution, difficulty, mistakeCheck) };
    } catch {
      // No puzzle for this seed: try the next one.
    }
  }
  throw new Error(`Could not generate a ${difficulty} sudoku`);
}

function readSetup(): { difficulty: Difficulty; mistakeCheck: boolean } {
  const v = readJSON<unknown>(PREF_KEY, null) as { difficulty?: unknown; mistakeCheck?: unknown } | null;
  const difficulty = DIFFICULTIES.includes(v?.difficulty as Difficulty) ? (v?.difficulty as Difficulty) : DEFAULT_SETUP.difficulty;
  return { difficulty, mistakeCheck: typeof v?.mistakeCheck === 'boolean' ? v.mistakeCheck : DEFAULT_SETUP.mistakeCheck };
}

/** Elements that answer Space / Enter themselves; the global hotkeys leave them alone. A disabled button answers nothing. */
function handlesActivationKeys(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  return (el.tagName === 'BUTTON' && !(el as HTMLButtonElement).disabled) || el.tagName === 'SUMMARY' || (el.tagName === 'A' && el.hasAttribute('href'));
}

/**
 * Whether Space / Enter belong to the focused control rather than to the game. While an overlay card is shown,
 * a control outside it that took focus from a pointer press (`clickFocused`) gives the keys up to the card, so
 * the card's shortcut works and the key does not re-click that control. A control reached with the keyboard, or
 * one inside the card, keeps them; a control of the locked board (a square, a cell, a pile) never does.
 * (`:focus-visible` cannot tell: Chrome turns it on with the key press itself.)
 */
function keyStaysOnControl(target: EventTarget | null, overlayUp: boolean, clickFocused: EventTarget | null): boolean {
  if (!handlesActivationKeys(target)) return false;
  if (!overlayUp) return true;
  const el = target as HTMLElement;
  if (el.closest('.arc-overlay')) return true;
  // A control of the (locked) board never answers while a card is up, even with keyboard focus: the card takes it.
  if (el.closest('.arc-game__board')) return false;
  return target !== clickFocused;
}

/** Drops a click-focused control's focus, so the key's release cannot activate it as well (keyboard focus stays). */
function releaseFocus(target: EventTarget | null, clickFocused: EventTarget | null): void {
  if (target === clickFocused && handlesActivationKeys(target)) (target as HTMLElement).blur();
}

export function SudokuGame(props: ArcadeGameProps = {}) {
  const { embedded = false } = props;
  const t = useMessages(MESSAGES);
  const k = useKitMessages();
  const [lang] = useLang();
  const rulesSections = useRulesSections();
  const num = useCallback((n: number) => formatNumber(n, lang), [lang]);

  const restoredEnv = useRestoredSession<SudokuSession>(GAME, SESSION_SCHEMA, isSudokuSession);
  // A solved puzzle is never resumed: it has already been recorded.
  const [boot] = useState(() => {
    const data = restoredEnv?.data;
    const usable = data && !data.play.solved ? data : null;
    if (usable) return { usable, seed: usable.seed, play: fromSession(usable) };
    const setup = readSetup();
    return { usable: null, ...makePuzzle(randomSeed(), setup.difficulty, setup.mistakeCheck) };
  });
  const restored = boot.usable;

  const [play, dispatch] = useReducer(playReducer, boot.play);
  const [seed, setSeed] = useState(boot.seed);
  const { difficulty, mistakeCheck, mistakes, hints } = play;
  const [phase, setPhase] = useState<Phase>(restored ? 'paused' : 'idle');
  const [welcomeBack, setWelcomeBack] = useState(restored !== null);
  const [runKey, setRunKey] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [hideResult, setHideResult] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const immersive = useImmersive(rootRef);

  const over = play.solved || finished;
  const progress = hasProgress(play);
  const inProgress = !over && phase !== 'idle';
  const interactive = phase === 'live' && !over && pending === null && !finishOpen;
  const running = interactive;

  const status: ArcadeStatus = phase === 'idle' ? 'idle' : over ? 'gameOver' : phase === 'paused' || pending ? 'paused' : 'running';
  const seconds = useRunTimer(running, runKey, runKey === 0 && restored ? (restoredEnv?.seconds ?? 0) : 0);
  // The clock of a solved puzzle is frozen at the moment it was solved.
  const frozen = useRef<number | null>(null);
  if (!play.solved) frozen.current = null;
  else if (frozen.current === null) frozen.current = seconds;
  const finalSeconds = frozen.current ?? seconds;

  const score = play.solved ? sudokuScore({ difficulty, seconds: finalSeconds, mistakes, hints }) : 0;

  const stats = useArcadeRun({
    gameId: GAME,
    status,
    score,
    seconds: finalSeconds,
    runKey,
    outcome: () => (finished ? 'finished' : 'win'),
    props,
  });

  const savedAt = useSessionAutosave({
    gameId: GAME,
    schema: SESSION_SCHEMA,
    // Nothing worth saving before the first digit or note; a fresh or finished puzzle drops the old save.
    enabled: (phase === 'live' || phase === 'paused') && !over && progress,
    discard: phase === 'idle' || over || !progress,
    data: toSession(seed, play, seconds),
    seconds,
    score: 0,
  });

  const wrong = useMemo(() => new Set(play.mistakeCheck ? wrongCells(play) : []), [play]);
  // Only right copies count: a wrong ninth copy must not lock the digit the player still needs.
  const counts = useMemo(() => Array.from({ length: 10 }, (_, d) => countPlaced(play, d)), [play]);
  const full = !play.solved && play.values.every((v) => v !== 0);

  // ── Run lifecycle ──────────────────────────────────────────
  const start = useCallback((d: Difficulty, check: boolean) => {
    const next = makePuzzle(randomSeed(), d, check);
    dispatch({ type: 'load', state: next.play });
    setSeed(next.seed);
    setPending(null);
    setWelcomeBack(false);
    setFinished(false);
    setShowResult(false);
    setHideResult(false);
    setSel(null);
    setNoteMode(false);
    setRunKey((n) => n + 1);
  }, []);

  const newGame = useCallback(() => {
    start(difficulty, mistakeCheck);
    setPhase('live');
  }, [start, difficulty, mistakeCheck]);

  const requestNew = useCallback(() => {
    if (inProgress && progress) setPending('restart');
    else newGame();
  }, [inProgress, progress, newGame]);

  const applyDifficulty = useCallback(
    (d: Difficulty) => {
      writeJSON(PREF_KEY, { difficulty: d, mistakeCheck });
      start(d, mistakeCheck);
      setPhase('idle');
    },
    [start, mistakeCheck],
  );

  const changeDifficulty = useCallback(
    (d: Difficulty) => {
      if (inProgress && progress) setPending(d);
      else applyDifficulty(d);
    },
    [inProgress, progress, applyDifficulty],
  );

  const changeMistakeCheck = useCallback(
    (on: boolean) => {
      writeJSON(PREF_KEY, { difficulty, mistakeCheck: on });
      // Switched on mid-run, the wrong digits already on the grid are charged as mistakes.
      dispatch(on && inProgress ? { type: 'checkOn' } : { type: 'setMistakeCheck', on });
    },
    [difficulty, inProgress],
  );

  const confirmPending = useCallback(() => {
    if (!pending) return;
    if (pending === 'restart') newGame();
    else applyDifficulty(pending);
  }, [pending, newGame, applyDifficulty]);
  const cancelPending = useCallback(() => setPending(null), []);

  const togglePause = useCallback(() => {
    if (pending) return;
    setWelcomeBack(false);
    setPhase((p) => (p === 'live' ? 'paused' : p === 'paused' ? 'live' : p));
  }, [pending]);

  const finishEarly = useCallback(() => {
    setWelcomeBack(false);
    setPending(null);
    setFinished(true);
    setShowResult(true);
  }, []);

  // Opening the rules pauses a live puzzle; closing them leaves it paused.
  const onRulesOpen = useCallback((open: boolean) => {
    if (open) setPhase((p) => (p === 'live' ? 'paused' : p));
  }, []);

  const discardSave = useCallback(() => {
    clearSession(GAME);
    applyDifficulty(difficulty);
  }, [applyDifficulty, difficulty]);

  // The result card waits a moment so the last digit is seen (finishing early shows it at once).
  useEffect(() => {
    if (!play.solved) return;
    const id = window.setTimeout(() => setShowResult(true), RESULT_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [play.solved, runKey]);

  // Leaving the tab pauses the puzzle, so no clock runs unseen.
  useEffect(() => {
    if (phase !== 'live') return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') setPhase((p) => (p === 'live' ? 'paused' : p));
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase]);

  // ── Input ──────────────────────────────────────────────────
  const selectCell = useCallback((c: number) => interactive && setSel(c), [interactive]);

  const enterDigit = useCallback(
    (digit: number) => {
      if (!interactive || sel === null) return;
      dispatch({ type: noteMode ? 'toggleNote' : 'enter', cell: sel, digit });
    },
    [interactive, sel, noteMode],
  );
  const erase = useCallback(() => {
    if (interactive && sel !== null) dispatch({ type: 'erase', cell: sel });
  }, [interactive, sel]);
  const undo = useCallback(() => interactive && dispatch({ type: 'undo' }), [interactive]);
  const giveHint = useCallback(() => interactive && dispatch({ type: 'hint', cell: sel }), [interactive, sel]);
  const toggleNotes = useCallback(() => setNoteMode((n) => !n), []);

  const primary = useCallback(() => {
    if (phase === 'idle') {
      setPhase('live');
      setWelcomeBack(false);
    } else if (over) newGame();
    else if (phase === 'paused') togglePause();
  }, [phase, over, newGame, togglePause]);

  const api = useRef({ primary, togglePause, requestNew, confirmPending, cancelPending, pending, interactive, sel, enterDigit, erase, undo, giveHint, toggleNotes, fullscreen: false, phase, overlayUp: false });
  api.current = { primary, togglePause, requestNew, confirmPending, cancelPending, pending, interactive, sel, enterDigit, erase, undo, giveHint, toggleNotes, fullscreen: immersive.active, phase, overlayUp: false };

  // The element a pointer press focused (a click on a setup button or a cell); a key press or keyboard focus clears it.
  // Kept outside the key handler, which is re-created when the puzzle ends.
  const focusSource = useRef<{ pressing: boolean; clickFocused: EventTarget | null }>({ pressing: false, clickFocused: null });
  useEffect(() => {
    const src = focusSource.current;
    const onPointerDown = (e: PointerEvent) => {
      src.pressing = true;
      // A press on the control that already has focus fires no focusin: it is click-focused from now on.
      const active = document.activeElement;
      if (active && active !== document.body && e.target instanceof Node && active.contains(e.target)) src.clickFocused = active;
    };
    const onFocusIn = (e: FocusEvent) => {
      src.clickFocused = src.pressing ? e.target : null;
      src.pressing = false;
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('focusin', onFocusIn, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('focusin', onFocusIn, true);
    };
  }, []);

  useEffect(() => {
    const src = focusSource.current;
    const onKey = (e: KeyboardEvent) => {
      src.pressing = false;
      // Ctrl/Cmd+Z is the one modified key a game answers to; form fields still keep it.
      const undoCombo = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'z' || e.key === 'Z');
      if (undoCombo) {
        const el = e.target as HTMLElement | null;
        const tag = el?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable === true) return;
        e.preventDefault();
        api.current.undo();
        return;
      }
      if (shouldIgnoreKey(e)) return;
      const a = api.current;
      if (a.pending) {
        if (e.key === 'Enter' && keyStaysOnControl(e.target, true, src.clickFocused)) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          releaseFocus(e.target, src.clickFocused);
          a.confirmPending();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          a.cancelPending();
        }
        return;
      }
      const arrow = ARROWS[e.key];
      if (arrow) {
        if (!a.interactive) return;
        e.preventDefault();
        setSel((cur) => {
          const at = cur ?? 40;
          if (cur === null) return at;
          const r = Math.min(8, Math.max(0, Math.floor(at / 9) + arrow[0]));
          const c = Math.min(8, Math.max(0, (at % 9) + arrow[1]));
          return r * 9 + c;
        });
        setFocusTick((n) => n + 1);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (keyStaysOnControl(e.target, a.overlayUp, src.clickFocused)) return;
        if (a.phase === 'live' && !over) return;
        e.preventDefault();
        releaseFocus(e.target, src.clickFocused);
        a.primary();
      } else if (e.key >= '1' && e.key <= '9' && e.key.length === 1) {
        a.enterDigit(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        if (a.interactive) e.preventDefault();
        a.erase();
      } else if (e.key === 'n' || e.key === 'N') {
        if (a.interactive) a.toggleNotes();
      } else if (e.key === 'z' || e.key === 'Z') {
        a.undo();
      } else if (e.key === 'h' || e.key === 'H') {
        a.giveHint();
      } else if (isKey(e, ARCADE_KEYS.pause)) {
        e.preventDefault();
        if (e.key === 'Escape' && a.fullscreen && a.phase !== 'live') return;
        a.togglePause();
      } else if (isKey(e, ARCADE_KEYS.restart)) {
        a.requestNew();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // `over` only gates Space on a finished puzzle, where primary starts the next one.
  }, [over]);

  // ── View ───────────────────────────────────────────────────
  const describe = useCallback(
    (c: number) => {
      const v = play.values[c];
      const what = [
        v ? t('cellDigit', { d: v }) : t('cellEmpty'),
        play.puzzle[c] !== 0 && t('cellGiven'),
        !v && play.notes[c] !== 0 && t('cellNotes', { n: noteDigits(play.notes[c]) }),
        c === sel && t('cellSelected'),
        wrong.has(c) && t('cellWrong'),
      ].filter(Boolean);
      return t('cellLabel', { r: Math.floor(c / 9) + 1, c: (c % 9) + 1, what: what.join(', ') });
    },
    [t, play.values, play.puzzle, play.notes, sel, wrong],
  );

  const best = Math.max(stats.best, score);
  const newBest = play.solved && score > 0 && score > stats.bestBeforeRun;
  const diffName = t(DIFFICULTY_KEY[difficulty]);
  const filled = play.values.reduce((n, v, c) => n + (v !== 0 && play.puzzle[c] === 0 ? 1 : 0), 0);

  let overlay: { title: string; message: string; actions: OverlayAction[] } | null = null;
  if (pending) {
    overlay = {
      title: t('confirmTitle'),
      message: t('confirmBody'),
      actions: [
        { label: t('confirmYes'), onClick: confirmPending, primary: true, kbd: 'Enter' },
        { label: t('confirmNo'), onClick: cancelPending, kbd: 'Esc' },
      ],
    };
  } else if (phase === 'idle') {
    overlay = {
      title: gameName(GAME, lang),
      message: t('idleBody', { difficulty: diffName }),
      actions: [{ label: k('start'), onClick: primary, primary: true, kbd: 'Space' }],
    };
  } else if (over) {
    if (showResult && !hideResult) {
      const message = finished
        ? t('resultFinished')
        : t(newBest ? 'resultSolvedBest' : 'resultSolvedBody', {
            difficulty: diffName,
            time: formatClock(finalSeconds),
            score: num(score),
            best: num(best),
          });
      overlay = {
        title: finished ? k('finishedEarly') : t('resultSolved'),
        message,
        actions: [
          { label: t('playAgain'), onClick: newGame, primary: true, kbd: 'Space' },
          { label: t('viewBoard'), onClick: () => setHideResult(true) },
        ],
      };
    }
  } else if (phase === 'paused') {
    overlay = welcomeBack
      ? {
          title: k('welcomeBack'),
          message: t('welcomeBody', { difficulty: diffName, filled: num(filled) }),
          actions: [
            { label: k('resume'), onClick: togglePause, primary: true, kbd: 'P' },
            { label: k('newGame'), onClick: newGame },
          ],
        }
      : {
          title: k('paused'),
          message: t('pausedBody'),
          actions: [
            { label: k('resume'), onClick: togglePause, primary: true, kbd: 'P' },
            { label: k('newGame'), onClick: requestNew, kbd: 'R' },
          ],
        };
  }

  // The key handler lets the card take Space / Enter from a click-focused control (see keyStaysOnControl).
  api.current.overlayUp = overlay !== null;

  const keyRows: [string, string][] = [
    ['← ↑ → ↓', t('keyMove')],
    ['1–9', t('keyDigit')],
    ['N', t('keyNote')],
    ['Backspace', t('keyErase')],
    ['Z', t('keyUndo')],
    ['H', t('keyHint')],
    ['R', t('keyNew')],
  ];

  return (
    <div ref={rootRef} className={`arc-game ${styles.game}`} style={{ '--game-color': 'var(--game-sudoku)' } as CSSProperties}>
      {!embedded && (
        <header className="arc-game__head">
          <div>
            <h1 className="arc-game__title">{gameName(GAME, lang)}</h1>
            <p className="arc-game__sub">{t('subtitle')}</p>
          </div>
        </header>
      )}

      <StatPanel
        status={status}
        items={[
          { label: k('score'), value: num(score) },
          { label: k('best'), value: num(best), highlight: newBest },
          { label: t('statMistakes'), value: num(mistakes) },
          { label: t('statHints'), value: num(hints) },
          { label: k('time'), value: formatClock(finalSeconds) },
        ]}
      />

      <div className={styles.layout}>
        <div className={styles.boardCol}>
          <div className={`arc-game__board arc-board-tap ${styles.boardWrap}`} data-testid="sudoku-frame">
            <Grid
              values={play.values}
              puzzle={play.puzzle}
              notes={play.notes}
              selected={sel}
              wrong={wrong}
              interactive={interactive}
              focusTick={focusTick}
              label={t('boardLabel')}
              describe={describe}
              onSelect={selectCell}
            />
            {overlay && <GameOverlay {...overlay} />}
          </div>
          <p className={styles.notice} role="status" aria-live="polite">
            {full ? t('noticeFull') : ''}
          </p>
          <NumberPad
            counts={counts}
            mistakeCheck={play.mistakeCheck}
            disabled={!interactive}
            noteMode={noteMode}
            onDigit={enterDigit}
            onErase={erase}
            onToggleNotes={toggleNotes}
          />
        </div>

        <aside className={styles.side}>
          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelGame')}</h2>
            <div className={styles.buttons}>
              <button
                type="button"
                className="arc-btn arc-btn--primary"
                onClick={phase === 'live' || phase === 'paused' ? (over ? newGame : togglePause) : primary}
                disabled={pending !== null}
              >
                {over ? t('playAgain') : phase === 'live' ? k('pause') : phase === 'paused' ? k('resume') : k('start')}
              </button>
              <button type="button" className="arc-btn" onClick={requestNew} disabled={phase === 'idle' || pending !== null}>
                {t('newPuzzle')}
              </button>
            </div>
            <div className={styles.tools}>
              <RulesButton sections={rulesSections} gameId={GAME} onOpenChange={onRulesOpen} hotkey={false} />
              <button type="button" className="arc-btn" onClick={undo} disabled={!interactive || play.history.length === 0}>
                {t('undo')}
              </button>
              <button type="button" className="arc-btn" onClick={giveHint} disabled={!interactive}>
                {t('hint')}
              </button>
              <FinishButton score={score} visible={inProgress} onFinish={finishEarly} onOpenChange={setFinishOpen} />
              <FullscreenButton immersive={immersive} />
            </div>
            <div className={styles.save}>
              <SaveBadge savedAt={phase !== 'idle' && !over ? savedAt : null} onDiscard={discardSave} />
            </div>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelSetup')}</h2>
            <Setup difficulty={difficulty} mistakeCheck={mistakeCheck} onDifficulty={changeDifficulty} onMistakeCheck={changeMistakeCheck} disabled={pending !== null} />
            <p className={styles.note}>{t('checkMistakesNote', { mistake: num(MISTAKE_PENALTY) })}</p>
            <p className={styles.note}>{t('noteScore', { max: num(MAX_SCORE), mistake: num(MISTAKE_PENALTY), hint: num(HINT_PENALTY) })}</p>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelSettings')}</h2>
            <div className={styles.settings}>
              <DentalToggle />
            </div>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelKeys')}</h2>
            <KeyHelp rows={keyRows} />
            <TouchHelp
              rows={[
                [t('touchTap'), t('touchTapAction')],
                [t('touchPad'), t('touchPadAction')],
                [t('touchNotes'), t('touchNotesAction')],
              ]}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}

export default SudokuGame;
