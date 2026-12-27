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
  useDental,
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
import { Board } from './components/Board';
import { DentalToggle } from './components/DentalToggle';
import { Picker } from './components/Picker';
import { Reveal } from './components/Reveal';
import { MESSAGES } from './i18n';
import { cluesOf } from './logic/clues';
import { hasProgress, initPlay, playReducer, wrongCells, type Tool } from './logic/play';
import { HINT_PENALTY, MAX_SCORE, MISTAKE_PENALTY, nonogramScore } from './logic/scoring';
import { fromSession, isNonogramSession, SESSION_SCHEMA, toSession, type NonogramSession } from './logic/session';
import { markSolved, readSolved } from './logic/solved';
import { useRulesSections } from './rules';
import styles from './NonogramGame.module.css';
import { findPicture, picturesFor, solutionOf } from './pictures/sets';
import type { Picture } from './pictures/types';

const GAME = 'nonogram' as const;
const PREF_KEY = 'nonogram.setup';
/** Lets the last cell show before the result card covers the board. */
export const RESULT_DELAY_MS = 700;

type Phase = 'idle' | 'live' | 'paused';
/** A picture to switch to, or a restart of the current one, waiting for the player's confirmation. */
type Pending = { pick: string } | 'restart';

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

function readMistakeCheck(): boolean {
  const v = readJSON<unknown>(PREF_KEY, null) as { mistakeCheck?: unknown } | null;
  return typeof v?.mistakeCheck === 'boolean' ? v.mistakeCheck : false;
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

const freshPlay = (p: Picture, mistakeCheck: boolean) => initPlay(p.id, p.size * p.size, mistakeCheck);

export function NonogramGame(props: ArcadeGameProps = {}) {
  const { embedded = false } = props;
  const t = useMessages(MESSAGES);
  const k = useKitMessages();
  const [lang] = useLang();
  const [dental] = useDental();
  const num = useCallback((n: number) => formatNumber(n, lang), [lang]);
  const rulesSections = useRulesSections();

  const restoredEnv = useRestoredSession<NonogramSession>(GAME, SESSION_SCHEMA, isNonogramSession);
  // A solved picture is never resumed: it has already been recorded.
  const [boot] = useState(() => {
    const data = restoredEnv?.data;
    if (data && !data.play.solved) return { usable: data, play: fromSession(data) };
    const first = picturesFor(dental).find((p) => p.size === 10) ?? picturesFor(dental)[0];
    return { usable: null, play: freshPlay(first, readMistakeCheck()) };
  });
  const restored = boot.usable;

  const [play, dispatch] = useReducer(playReducer, boot.play);
  const { mistakeCheck, mistakes, hints } = play;
  // The picture is looked up in both sets, so an in-progress picture of the other set stays resumable.
  const picture = findPicture(play.pictureId) ?? picturesFor(false)[0];
  const size = picture.size;
  const clues = useMemo(() => cluesOf(picture.rows), [picture]);
  const solution = useMemo(() => solutionOf(picture), [picture]);
  const pictureName = picture.names[lang];

  const [phase, setPhase] = useState<Phase>(restored ? 'paused' : 'idle');
  const [welcomeBack, setWelcomeBack] = useState(restored !== null);
  const [runKey, setRunKey] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [hideResult, setHideResult] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const [tool, setTool] = useState<Tool>('fill');
  const [solvedMap, setSolvedMap] = useState(readSolved);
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
  // The clock of a solved picture is frozen at the moment it was solved.
  const frozen = useRef<number | null>(null);
  if (!play.solved) frozen.current = null;
  else if (frozen.current === null) frozen.current = seconds;
  const finalSeconds = frozen.current ?? seconds;

  const score = play.solved ? nonogramScore({ size, seconds: finalSeconds, mistakes, hints }) : 0;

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
    // Nothing worth saving before the first mark; a fresh or finished picture drops the old save.
    enabled: (phase === 'live' || phase === 'paused') && !over && progress,
    discard: phase === 'idle' || over || !progress,
    data: toSession(play, seconds),
    seconds,
    score: 0,
  });

  // The solved-pictures record keeps the best score of each picture (once per run).
  const recordedRun = useRef<number | null>(null);
  useEffect(() => {
    if (!play.solved || recordedRun.current === runKey) return;
    recordedRun.current = runKey;
    setSolvedMap(markSolved(play.pictureId, score));
  }, [play.solved, play.pictureId, runKey, score]);

  const wrong = useMemo(() => new Set(play.mistakeCheck ? wrongCells(play.marks, solution) : []), [play.mistakeCheck, play.marks, solution]);

  // ── Run lifecycle ──────────────────────────────────────────
  const load = useCallback((p: Picture, check: boolean) => {
    dispatch({ type: 'load', state: freshPlay(p, check) });
    setPending(null);
    setWelcomeBack(false);
    setFinished(false);
    setShowResult(false);
    setHideResult(false);
    setSel(null);
    setRunKey((n) => n + 1);
  }, []);

  const playPicture = useCallback(
    (p: Picture) => {
      load(p, mistakeCheck);
      setPhase('live');
    },
    [load, mistakeCheck],
  );

  const newGame = useCallback(() => playPicture(picture), [playPicture, picture]);

  const requestNew = useCallback(() => {
    if (inProgress && progress) setPending('restart');
    else newGame();
  }, [inProgress, progress, newGame]);

  const pick = useCallback(
    (id: string) => {
      const p = findPicture(id);
      if (!p) return;
      if (id === play.pictureId && !over) return;
      if (inProgress && progress && id !== play.pictureId) setPending({ pick: id });
      else playPicture(p);
    },
    [play.pictureId, over, inProgress, progress, playPicture],
  );

  const changeMistakeCheck = useCallback(
    (on: boolean) => {
      writeJSON(PREF_KEY, { mistakeCheck: on });
      // Switched on mid-run, the wrong fills already on the board are charged as mistakes.
      dispatch(on && inProgress ? { type: 'checkOn', solution } : { type: 'setMistakeCheck', on });
    },
    [inProgress, solution],
  );

  const confirmPending = useCallback(() => {
    if (!pending) return;
    if (pending === 'restart') newGame();
    else {
      const p = findPicture(pending.pick);
      if (p) playPicture(p);
      else setPending(null);
    }
  }, [pending, newGame, playPicture]);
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

  // Opening the rules pauses a live picture; closing them leaves it paused.
  const onRulesOpen = useCallback((open: boolean) => {
    if (open) setPhase((p) => (p === 'live' ? 'paused' : p));
  }, []);

  const discardSave = useCallback(() => {
    clearSession(GAME);
    load(picture, mistakeCheck);
    setPhase('idle');
  }, [load, picture, mistakeCheck]);

  // Dental mode swaps the picker's set. Only a fresh idle board follows it: a picture being played (or restarted
  // with New game / Play again, even one of the other set resumed from a save) keeps its picture.
  useEffect(() => {
    if (phase !== 'idle' || over || progress) return;
    const set = picturesFor(dental);
    if (set.some((p) => p.id === play.pictureId)) return;
    const next = set.find((p) => p.size === size) ?? set[0];
    load(next, mistakeCheck);
  }, [dental, over, progress, phase, play.pictureId, size, mistakeCheck, load]);

  // The result card waits a moment so the last cell is seen (finishing early shows it at once).
  useEffect(() => {
    if (!play.solved) return;
    const id = window.setTimeout(() => setShowResult(true), RESULT_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [play.solved, runKey]);

  // Leaving the tab pauses the picture, so no clock runs unseen.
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
  const stroke = useCallback(
    (cells: number[], using: Tool) => {
      if (interactive) dispatch({ type: 'stroke', cells, tool: using, solution });
    },
    [interactive, solution],
  );
  const undo = useCallback(() => interactive && dispatch({ type: 'undo' }), [interactive]);
  const giveHint = useCallback(() => interactive && dispatch({ type: 'hint', solution }), [interactive, solution]);

  const primary = useCallback(() => {
    if (phase === 'idle') {
      setPhase('live');
      setWelcomeBack(false);
    } else if (over) newGame();
    else if (phase === 'paused') togglePause();
  }, [phase, over, newGame, togglePause]);

  const api = useRef({ primary, togglePause, requestNew, confirmPending, cancelPending, pending, interactive, sel, stroke, undo, giveHint, size, fullscreen: false, phase, over, overlayUp: false });
  api.current = { primary, togglePause, requestNew, confirmPending, cancelPending, pending, interactive, sel, stroke, undo, giveHint, size, fullscreen: immersive.active, phase, over, overlayUp: false };

  // The element a pointer press focused (a click on a setup button); a key press or keyboard focus clears it.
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
          const n = a.size;
          const mid = Math.floor(n / 2) * n + Math.floor(n / 2);
          if (cur === null) return mid;
          const r = Math.min(n - 1, Math.max(0, Math.floor(cur / n) + arrow[0]));
          const c = Math.min(n - 1, Math.max(0, (cur % n) + arrow[1]));
          return r * n + c;
        });
        setFocusTick((n) => n + 1);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (keyStaysOnControl(e.target, a.overlayUp, src.clickFocused)) return;
        if (e.key === ' ' && a.interactive) {
          e.preventDefault();
          if (a.sel !== null) a.stroke([a.sel], 'fill');
          return;
        }
        if (a.phase === 'live' && !a.over) return;
        e.preventDefault();
        releaseFocus(e.target, src.clickFocused);
        a.primary();
      } else if (e.key === 'x' || e.key === 'X') {
        if (a.interactive && a.sel !== null) a.stroke([a.sel], 'cross');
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
  }, []);

  // ── View ───────────────────────────────────────────────────
  const describe = useCallback(
    (c: number) => {
      const m = play.marks[c];
      const what = [
        m === 1 ? t('cellFilled') : m === 2 ? t('cellCross') : t('cellEmpty'),
        c === sel && t('cellSelected'),
        play.mistakeCheck && wrong.has(c) && t('cellWrong'),
      ].filter(Boolean);
      return t('cellLabel', { r: Math.floor(c / size) + 1, c: (c % size) + 1, what: what.join(', ') });
    },
    [t, play.marks, play.mistakeCheck, sel, wrong, size],
  );
  const lineLabel = useCallback(
    (key: 'rowClue' | 'colClue') => (i: number, clue: string, done: boolean) => {
      const text = t(key, { [key === 'rowClue' ? 'r' : 'c']: i + 1, clue });
      return done ? `${text}, ${t('clueDone')}` : text;
    },
    [t],
  );

  const best = Math.max(stats.best, score);
  const newBest = play.solved && score > 0 && score > stats.bestBeforeRun;
  const filled = play.marks.filter((m) => m === 1).length;
  const idleName = { name: pictureName, size };

  let overlay: { title: string; message: string; actions: OverlayAction[]; reveal?: boolean } | null = null;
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
      message: t('idleBody', idleName),
      actions: [{ label: k('start'), onClick: primary, primary: true, kbd: 'Space' }],
    };
  } else if (over) {
    if (showResult && !hideResult) {
      const message = finished
        ? t('resultFinished')
        : t(newBest ? 'resultSolvedBest' : 'resultSolvedBody', {
            name: pictureName,
            time: formatClock(finalSeconds),
            score: num(score),
            best: num(best),
          });
      overlay = {
        title: finished ? k('finishedEarly') : t('resultSolved'),
        message,
        reveal: !finished,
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
          message: t('welcomeBody', { name: pictureName, filled: num(filled) }),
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
    ['Space', t('keyFill')],
    ['X', t('keyCross')],
    ['Z', t('keyUndo')],
    ['H', t('keyHint')],
    ['R', t('keyNew')],
  ];

  return (
    <div ref={rootRef} className={`arc-game ${styles.game}`} style={{ '--game-color': 'var(--game-nonogram)' } as CSSProperties}>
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
          <div className={`arc-game__board arc-board-tap ${styles.boardWrap}`} data-testid="nonogram-frame" data-picture={picture.id}>
            <Board
              size={size}
              clues={clues}
              marks={play.marks}
              wrong={wrong}
              tool={tool}
              selected={sel}
              interactive={interactive}
              focusTick={focusTick}
              label={t('boardLabel')}
              describe={describe}
              rowLabel={lineLabel('rowClue')}
              colLabel={lineLabel('colClue')}
              onSelect={selectCell}
              onStroke={stroke}
            />
            {overlay && (
              <GameOverlay title={overlay.title} message={overlay.message} actions={overlay.actions}>
                {overlay.reveal && <Reveal picture={picture} label={t('pictureImage', { name: pictureName })} />}
              </GameOverlay>
            )}
          </div>
          <div className={styles.toolbar} role="group" aria-label={t('toolGroup')}>
            <div className="arc-segmented">
              <button type="button" aria-pressed={tool === 'fill'} aria-keyshortcuts="Space" disabled={!interactive} onClick={() => setTool('fill')}>
                <span aria-hidden="true">■ </span>
                {t('toolFill')}
              </button>
              <button type="button" aria-pressed={tool === 'cross'} aria-keyshortcuts="X" disabled={!interactive} onClick={() => setTool('cross')}>
                <span aria-hidden="true">✕ </span>
                {t('toolCross')}
              </button>
            </div>
            <button type="button" className="arc-btn" onClick={undo} disabled={!interactive || play.history.length === 0}>
              {t('undo')}
            </button>
            <button type="button" className="arc-btn" onClick={giveHint} disabled={!interactive}>
              {t('hint')}
            </button>
          </div>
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
                {t('newPicture')}
              </button>
            </div>
            <div className={styles.tools}>
              <RulesButton sections={rulesSections} gameId={GAME} onOpenChange={onRulesOpen} hotkey={false} />
              <FinishButton score={score} visible={inProgress} onFinish={finishEarly} onOpenChange={setFinishOpen} />
              <FullscreenButton immersive={immersive} />
            </div>
            <div className={styles.save}>
              <SaveBadge savedAt={phase !== 'idle' && !over ? savedAt : null} onDiscard={discardSave} />
            </div>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelPictures')}</h2>
            <Picker pictures={picturesFor(dental)} currentId={play.pictureId} solved={solvedMap} disabled={pending !== null} onPick={pick} />
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelSettings')}</h2>
            <div className={styles.settings}>
              <button type="button" className="arc-btn" aria-pressed={mistakeCheck} onClick={() => changeMistakeCheck(!mistakeCheck)}>
                <span aria-hidden="true">{mistakeCheck ? '☑' : '☐'} </span>
                {t('checkMistakes')}
              </button>
              <DentalToggle />
            </div>
            <p className={styles.note}>{t('checkMistakesNote', { mistake: num(MISTAKE_PENALTY) })}</p>
            <p className={styles.note}>{t('noteScore', { max: num(MAX_SCORE), mistake: num(MISTAKE_PENALTY), hint: num(HINT_PENALTY) })}</p>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelKeys')}</h2>
            <KeyHelp rows={keyRows} />
            <TouchHelp
              rows={[
                [t('touchTap'), t('touchTapAction')],
                [t('touchLong'), t('touchLongAction')],
                [t('touchTool'), t('touchToolAction')],
                [t('touchScroll'), t('touchScrollAction')],
                [t('mouseRight'), t('mouseRightAction')],
              ]}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}

export default NonogramGame;
