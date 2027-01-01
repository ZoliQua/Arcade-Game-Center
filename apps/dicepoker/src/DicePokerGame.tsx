import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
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
import { DentalToggle } from './components/DentalToggle';
import { DieView } from './components/DieView';
import { ScoreSheet } from './components/ScoreSheet';
import { Setup } from './components/Setup';
import { useAITurn } from './hooks/useAITurn';
import { MESSAGES, MODE_KEY, ROW_KEY } from './i18n';
import { filledCount, initPlay, isOver, isVsAI, MODES, newPlayState, playReducer, turnNumber, type Mode } from './logic/play';
import { dicePokerScore, finishedScore, MAX_SCORE, outcomeOf, WIN_BONUS } from './logic/scoring';
import { useRulesSections } from './rules';
import { isDicePokerSession, SESSION_SCHEMA, toSession, type DicePokerSession } from './logic/session';
import { ROWS, rowScore, sheetTotal, type RowId } from './logic/sheet';
import styles from './DicePokerGame.module.css';

const GAME = 'dicepoker' as const;
const PREF_KEY = 'dicepoker.setup';
const NUMBERS_KEY = 'dicepoker.numbers';
const DEFAULT_MODE: Mode = 'solo';
/** Lets the last row show before the result card covers the sheet. */
export const RESULT_DELAY_MS = 800;

type Phase = 'idle' | 'live' | 'paused';
type Pending = { kind: 'restart' } | { kind: 'setup'; mode: Mode } | { kind: 'zero'; row: RowId };

const DICE_IDX = [0, 1, 2, 3, 4] as const;

const newSeed = () => Math.floor(Math.random() * 0x100000000) >>> 0;

function readMode(): Mode {
  const v = readJSON<unknown>(PREF_KEY, null) as { mode?: unknown } | null;
  return MODES.includes(v?.mode as Mode) ? (v?.mode as Mode) : DEFAULT_MODE;
}

/** Elements that answer Space / Enter themselves; the global hotkeys leave them alone. A disabled button answers nothing. */
function handlesActivationKeys(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  return (el.tagName === 'BUTTON' && !(el as HTMLButtonElement).disabled) || el.tagName === 'SUMMARY' || (el.tagName === 'A' && el.hasAttribute('href'));
}

const inBoard = (target: EventTarget | null) => !!(target as HTMLElement | null)?.closest?.('.arc-game__board');

/**
 * Whether Space / Enter belong to the focused control rather than to the game. While an overlay card is shown,
 * a control outside it that took focus from a pointer press (`clickFocused`) gives the keys up to the card, so
 * the card's shortcut works and the key does not re-click that control. A control reached with the keyboard, or
 * one inside the card, keeps them; a die or a row of the covered board never does.
 * (`:focus-visible` cannot tell: Chrome turns it on with the key press itself.)
 */
function keyStaysOnControl(target: EventTarget | null, overlayUp: boolean, clickFocused: EventTarget | null): boolean {
  if (!handlesActivationKeys(target)) return false;
  if (!overlayUp) return true;
  const el = target as HTMLElement;
  if (el.closest('.arc-overlay')) return true;
  if (inBoard(el)) return false;
  return target !== clickFocused;
}

/** Drops a click-focused control's focus, so the key's release cannot activate it as well (keyboard focus stays). */
function releaseFocus(target: EventTarget | null, clickFocused: EventTarget | null): void {
  if (target === clickFocused && handlesActivationKeys(target)) (target as HTMLElement).blur();
}

const LockIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" className={styles.lockIcon}>
    <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <rect x="2.5" y="7" width="11" height="8" rx="1.5" fill="currentColor" />
  </svg>
);

export function DicePokerGame(props: ArcadeGameProps = {}) {
  const { embedded = false } = props;
  const t = useMessages(MESSAGES);
  const k = useKitMessages();
  const [dental] = useDental();
  const rulesSections = useRulesSections();
  const [lang] = useLang();
  const num = useCallback((n: number) => formatNumber(n, lang), [lang]);

  const restoredEnv = useRestoredSession<DicePokerSession>(GAME, SESSION_SCHEMA, isDicePokerSession);
  // A finished game is never resumed: it has already been recorded.
  const [boot] = useState(() => {
    const data = restoredEnv?.data;
    const usable = data && !data.play.over ? data : null;
    return { usable, play: initPlay(usable ? usable.play : newPlayState(readMode(), newSeed())) };
  });
  const restored = boot.usable;

  const [play, dispatch] = useReducer(playReducer, boot.play);
  const s = play.state;
  const { mode, dice, held, rollsLeft, sheets } = s;
  const [phase, setPhase] = useState<Phase>(restored ? 'paused' : 'idle');
  const [welcomeBack, setWelcomeBack] = useState(restored !== null);
  const [runKey, setRunKey] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [hideResult, setHideResult] = useState(false);
  const [focusRow, setFocusRow] = useState<RowId | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [numbers, setNumbersState] = useState(() => readJSON<unknown>(NUMBERS_KEY, false) === true);
  const rootRef = useRef<HTMLDivElement>(null);
  const immersive = useImmersive(rootRef);

  const over = isOver(play);
  const vs = isVsAI(mode);
  const humanTurn = s.turn === 'human';
  const inProgress = !over && phase !== 'idle';
  const interactive = phase === 'live' && !over && pending === null && !finishOpen && humanTurn;
  const running = phase === 'live' && !over && pending === null && !finishOpen;
  /** Nothing worth saving or confirming before the first roll. */
  const started = dice !== null || filledCount(sheets.human) > 0;
  const canHold = interactive && dice !== null && rollsLeft > 0;
  const canRoll = interactive && rollsLeft > 0;

  const status: ArcadeStatus = phase === 'idle' ? 'idle' : over ? 'gameOver' : phase === 'paused' || pending ? 'paused' : 'running';
  const seconds = useRunTimer(running, runKey, runKey === 0 && restored ? (restoredEnv?.seconds ?? 0) : 0);

  const humanTotal = sheetTotal(sheets.human);
  const aiTotal = sheetTotal(sheets.ai);
  const score = play.finished ? finishedScore(sheets.human) : s.over ? dicePokerScore({ mode, human: sheets.human, ai: sheets.ai }) : humanTotal;

  const stats = useArcadeRun({
    gameId: GAME,
    status,
    score,
    seconds,
    runKey,
    outcome: () => outcomeOf(play.state, play.finished),
    props,
  });

  const savedAt = useSessionAutosave({
    gameId: GAME,
    schema: SESSION_SCHEMA,
    enabled: (phase === 'live' || phase === 'paused') && !over && started,
    discard: phase === 'idle' || over || !started,
    data: toSession(s, seconds),
    seconds,
    score: humanTotal,
  });

  useAITurn(play, dispatch, running);

  // ── Run lifecycle ──────────────────────────────────────────
  const start = useCallback((m: Mode) => {
    dispatch({ type: 'new', state: newPlayState(m, newSeed()) });
    setPending(null);
    setWelcomeBack(false);
    setShowResult(false);
    setHideResult(false);
    setFocusRow(null);
    setRunKey((n) => n + 1);
  }, []);

  const newGame = useCallback(() => {
    start(mode);
    setPhase('live');
  }, [start, mode]);

  const requestNew = useCallback(() => {
    if (inProgress && started) setPending({ kind: 'restart' });
    else newGame();
  }, [inProgress, started, newGame]);

  const applySetup = useCallback(
    (m: Mode) => {
      writeJSON(PREF_KEY, { mode: m });
      start(m);
      setPhase('idle');
    },
    [start],
  );

  const changeSetup = useCallback(
    (m: Mode) => {
      if (inProgress && started) setPending({ kind: 'setup', mode: m });
      else applySetup(m);
    },
    [inProgress, started, applySetup],
  );

  const confirmPending = useCallback(() => {
    if (!pending) return;
    if (pending.kind === 'restart') newGame();
    else if (pending.kind === 'setup') applySetup(pending.mode);
    else {
      setPending(null);
      dispatch({ type: 'pick', row: pending.row });
    }
  }, [pending, newGame, applySetup]);
  const cancelPending = useCallback(() => setPending(null), []);

  const togglePause = useCallback(() => {
    if (pending) return;
    setWelcomeBack(false);
    setPhase((p) => (p === 'live' ? 'paused' : p === 'paused' ? 'live' : p));
  }, [pending]);

  const finishEarly = useCallback(() => {
    setWelcomeBack(false);
    setPending(null);
    dispatch({ type: 'finish' });
    setShowResult(true);
  }, []);

  // Opening the rules pauses a live game; closing them leaves it paused.
  const onRulesOpen = useCallback((open: boolean) => {
    if (open) setPhase((p) => (p === 'live' ? 'paused' : p));
  }, []);

  const discardSave = useCallback(() => {
    clearSession(GAME);
    applySetup(mode);
  }, [applySetup, mode]);

  const setNumbers = useCallback((on: boolean) => {
    writeJSON(NUMBERS_KEY, on);
    setNumbersState(on);
  }, []);

  // The result card waits a moment so the last row is seen (finishing early shows it at once).
  useEffect(() => {
    if (!s.over || play.finished) return;
    const id = window.setTimeout(() => setShowResult(true), RESULT_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [s.over, play.finished, runKey]);

  // Leaving the tab pauses the game, so no clock runs unseen.
  useEffect(() => {
    if (phase !== 'live') return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') setPhase((p) => (p === 'live' ? 'paused' : p));
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase]);

  // ── Moves ──────────────────────────────────────────────────
  const doRoll = useCallback(() => {
    if (canRoll) dispatch({ type: 'roll' });
  }, [canRoll]);

  const toggle = useCallback(
    (i: number) => {
      if (canHold) dispatch({ type: 'hold', index: i });
    },
    [canHold],
  );

  /** Writes a row; a zero asks first. */
  const pick = useCallback(
    (row: RowId) => {
      if (!interactive || dice === null || sheets.human[row] !== undefined) return;
      setFocusRow(row);
      if (rowScore(row, dice) === 0) setPending({ kind: 'zero', row });
      else dispatch({ type: 'pick', row });
    },
    [interactive, dice, sheets.human],
  );

  const openRows = ROWS.filter((r) => sheets.human[r] === undefined);
  const moveCursor = useCallback(
    (delta: 1 | -1) => {
      if (!interactive || dice === null || openRows.length === 0) return;
      const at = focusRow ? openRows.indexOf(focusRow) : -1;
      const next = at < 0 ? (delta > 0 ? 0 : openRows.length - 1) : Math.min(openRows.length - 1, Math.max(0, at + delta));
      setFocusRow(openRows[next]!);
      setFocusTick((n) => n + 1);
    },
    // openRows follows sheets.human
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [interactive, dice, focusRow, sheets.human],
  );

  const pickCursor = useCallback(() => {
    if (focusRow && sheets.human[focusRow] === undefined) pick(focusRow);
  }, [focusRow, sheets.human, pick]);

  const primary = useCallback(() => {
    if (phase === 'idle') {
      setPhase('live');
      setWelcomeBack(false);
    } else if (over) newGame();
    else if (phase === 'paused') togglePause();
    else doRoll();
  }, [phase, over, newGame, togglePause, doRoll]);

  /** Whether an overlay card is up; set while rendering, read by the key handler. */
  const overlayUp = useRef(false);
  const api = useRef({ primary, togglePause, confirmPending, cancelPending, pending, doRoll, toggle, moveCursor, pickCursor, fullscreen: false, phase });
  api.current = { primary, togglePause, confirmPending, cancelPending, pending, doRoll, toggle, moveCursor, pickCursor, fullscreen: immersive.active, phase };

  // The element a pointer press focused (a click on a setup button, a die or a row); a key press or keyboard focus clears it.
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
      if (shouldIgnoreKey(e)) return;
      const a = api.current;
      if (a.pending) {
        // Only Enter confirms (a zero or a restart); Space never does.
        if (e.key === 'Enter') {
          if (keyStaysOnControl(e.target, true, src.clickFocused)) return;
          e.preventDefault();
          releaseFocus(e.target, src.clickFocused);
          a.confirmPending();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          a.cancelPending();
        }
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (overlayUp.current) {
          if (keyStaysOnControl(e.target, true, src.clickFocused)) return;
          e.preventDefault();
          releaseFocus(e.target, src.clickFocused);
          a.primary();
          return;
        }
        if (e.key === ' ') {
          // A control with keyboard focus (a die, a row, any button) keeps Space: it presses that control. Space rolls
          // only with nothing focused, or after a mouse click focused the control; that focus is then dropped, so
          // the key's release cannot press the control as well.
          if (handlesActivationKeys(e.target) && e.target !== src.clickFocused) return;
          e.preventDefault();
          releaseFocus(e.target, src.clickFocused);
          a.doRoll();
          return;
        }
        // Enter: a focused control answers itself (a row writes, a die holds); otherwise the cursor row is written.
        if (handlesActivationKeys(e.target)) return;
        e.preventDefault();
        a.pickCursor();
        return;
      }
      if (e.key >= '1' && e.key <= '5' && e.key.length === 1) {
        e.preventDefault();
        a.toggle(Number(e.key) - 1);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        a.doRoll();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        a.moveCursor(e.key === 'ArrowDown' ? 1 : -1);
      } else if (isKey(e, ARCADE_KEYS.pause)) {
        e.preventDefault();
        if (e.key === 'Escape' && a.fullscreen && a.phase !== 'live') return;
        a.togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ── View ───────────────────────────────────────────────────
  const best = Math.max(stats.best, score);
  const newBest = over && score > 0 && score > stats.bestBeforeRun;
  const levelName = t(MODE_KEY[mode]);
  const outcome = outcomeOf(s, play.finished);

  const resultCard = (): { title: string; message: string } | null => {
    if (!over) return null;
    let title: string;
    if (play.finished) title = k('finishedEarly');
    else if (!vs) title = t('resultSolo');
    else title = t(outcome === 'win' ? 'resultWin' : outcome === 'loss' ? 'resultLoss' : 'resultDraw');
    const parts: string[] = [];
    if (vs) parts.push(t('resultTotals', { you: num(humanTotal), ai: num(aiTotal) }));
    if (play.finished) parts.push(t('resultFinished'));
    else if (vs && outcome === 'win') parts.push(t('resultBonus', { bonus: num(WIN_BONUS[mode]) }));
    parts.push(t(newBest ? 'resultRankedBest' : 'resultRanked', { score: num(score), best: num(best) }));
    return { title, message: parts.join(' ') };
  };

  // Under the board: what the AI just wrote is a live region; at game over the result is named at once outside
  // it (the card follows a moment later and is the one announcement).
  const liveNotice = !over && vs && play.lastAi ? t('aiWrote', { score: num(play.lastAi.value), row: t(ROW_KEY[play.lastAi.row]) }) : '';
  const resultNotice = over ? (resultCard()?.title ?? '') : '';
  const hint = interactive ? t(dice === null ? 'hintRoll' : rollsLeft > 0 ? 'hintHold' : 'hintPick') : '';

  let overlay: { title: string; message: string; actions: OverlayAction[] } | null = null;
  if (pending?.kind === 'zero') {
    overlay = {
      title: t('zeroTitle', { row: t(ROW_KEY[pending.row]) }),
      message: t('zeroBody'),
      actions: [
        { label: t('zeroYes'), onClick: confirmPending, primary: true, kbd: 'Enter' },
        { label: t('zeroNo'), onClick: cancelPending, kbd: 'Esc' },
      ],
    };
  } else if (pending) {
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
      message: vs ? t('idleAi', { level: levelName }) : t('idleSolo'),
      actions: [{ label: k('start'), onClick: primary, primary: true, kbd: 'Space' }],
    };
  } else if (over) {
    const card = resultCard();
    if (card && showResult && !hideResult) {
      overlay = {
        ...card,
        actions: [
          { label: t('playAgain'), onClick: newGame, primary: true, kbd: 'Space' },
          { label: t('viewSheet'), onClick: () => setHideResult(true) },
        ],
      };
    }
  } else if (phase === 'paused') {
    overlay = welcomeBack
      ? {
          title: k('welcomeBack'),
          message: t('welcomeBody'),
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
            { label: k('newGame'), onClick: requestNew },
          ],
        };
  }

  // The key handler lets the card take Space / Enter from a click-focused control (see keyStaysOnControl).
  overlayUp.current = overlay !== null;

  const keyRows: [string, string][] = [
    ['1–5', t('keyHold')],
    ['R', t('keyRoll')],
    ['Space', t('keySpace')],
    ['↑ ↓', t('keyRows')],
    ['Enter', t('keyWrite')],
    ['Esc P', t('keyPause')],
  ];
  const note = vs ? t('noteAi', { bonus: num(WIN_BONUS[mode]), max: num(MAX_SCORE) }) : t('noteSolo');

  const statItems = [
    { label: t('statTurn'), value: `${num(turnNumber(s))}/${num(ROWS.length)}` },
    { label: t('statRolls'), value: num(rollsLeft) },
    { label: t('statTotal'), value: num(humanTotal) },
    // Against the AI the AI total takes Best's tile (six tiles do not fit at 375 px; the result card names Best,
    // which includes win bonuses and so does not compare with the running total anyway).
    vs ? { label: t('statAi'), value: num(aiTotal) } : { label: t('statBest'), value: num(best), highlight: newBest },
    { label: k('time'), value: formatClock(seconds) },
  ];

  return (
    <div ref={rootRef} className={`arc-game ${styles.game}`} style={{ '--game-color': 'var(--game-dicepoker)' } as CSSProperties}>
      {!embedded && (
        <header className="arc-game__head">
          <div>
            <h1 className="arc-game__title">{gameName(GAME, lang)}</h1>
            <p className="arc-game__sub">{t('subtitle')}</p>
          </div>
        </header>
      )}

      <StatPanel status={status} statusLabel={status === 'running' ? t(humanTurn ? 'turnYou' : 'turnAi') : undefined} items={statItems} />

      <div className={styles.layout}>
        <div className={styles.boardCol}>
          <div className={`arc-game__board arc-board-tap ${styles.board}`} data-testid="dp-frame" data-dental={dental}>
            <section className={styles.table} aria-label={t(humanTurn ? 'diceYours' : 'diceAi')} data-turn={s.turn}>
              {vs && (
                <p className={styles.whose} data-testid="dp-whose">
                  {t(humanTurn ? 'diceYours' : 'diceAi')}
                </p>
              )}
              <div className={styles.tray} data-testid="dice-tray">
                <div className={styles.heldStrip} aria-hidden="true">
                  <span>{t('heldStrip')}</span>
                </div>
                {DICE_IDX.map((i) => {
                  const face = dice ? dice[i] : null;
                  const isHeld = dice !== null && held[i] === true;
                  const tumble = play.rollId > 0 && play.rolled[i] === true;
                  const label = face === null ? t('dieEmpty', { n: i + 1 }) : `${t('dieLabel', { n: i + 1, face })}${isHeld ? `, ${t('dieHeld')}` : ''}`;
                  return (
                    <button
                      key={i}
                      type="button"
                      className={styles.die}
                      data-die={i}
                      data-face={face ?? undefined}
                      data-held={isHeld || undefined}
                      data-place={isHeld ? 'held' : 'table'}
                      aria-pressed={face === null ? undefined : isHeld}
                      aria-disabled={!canHold || undefined}
                      aria-label={label}
                      style={{ gridColumn: i + 1, gridRow: isHeld ? 1 : 2 }}
                      onClick={() => toggle(i)}
                    >
                      <span key={tumble ? `r${play.rollId}` : 'still'} className={tumble ? styles.tumble : styles.still}>
                        <DieView face={face} numeral={numbers} dental={dental} className={styles.dieSvg} />
                      </span>
                      {isHeld && (
                        <span className={styles.lock} data-testid="lock">
                          <LockIcon />
                          {t('heldTag')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <button type="button" className={`arc-btn arc-btn--primary ${styles.roll}`} onClick={doRoll} disabled={!canRoll} data-testid="roll">
                {t('roll', { n: num(rollsLeft) })}
              </button>
            </section>
            <ScoreSheet
              human={sheets.human}
              ai={vs ? sheets.ai : null}
              dice={humanTurn ? dice : null}
              pickable={interactive && dice !== null}
              onPick={pick}
              focusRow={focusRow}
              focusTick={focusTick}
              lastAi={vs ? (play.lastAi?.row ?? null) : null}
            />
            {overlay && <GameOverlay {...overlay} />}
          </div>
          <p className={styles.hint} data-testid="dp-hint">
            {hint}
          </p>
          <p className={styles.notice} data-testid="dp-notice">
            <span role="status" aria-live="polite" data-testid="dp-live">
              {liveNotice}
            </span>
            {resultNotice && <span data-testid="dp-result-line">{resultNotice}</span>}
          </p>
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
                {k('newGame')}
              </button>
            </div>
            <div className={styles.tools}>
              <RulesButton sections={rulesSections} gameId={GAME} onOpenChange={onRulesOpen} hotkey={false} />
              <FinishButton score={finishedScore(sheets.human)} visible={inProgress} onFinish={finishEarly} onOpenChange={setFinishOpen} />
              <FullscreenButton immersive={immersive} />
            </div>
            <div className={styles.save}>
              <SaveBadge savedAt={phase !== 'idle' && !over ? savedAt : null} onDiscard={discardSave} />
            </div>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelSetup')}</h2>
            <Setup mode={mode} onChange={changeSetup} disabled={pending !== null} />
            <p className={styles.note}>{note}</p>
            {dental && <p className={styles.note}>{t('noteDental')}</p>}
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelSettings')}</h2>
            <div className={styles.settings}>
              <label className="arc-field">
                <input type="checkbox" checked={numbers} onChange={(e) => setNumbers(e.currentTarget.checked)} />
                <span>{t('numbers')}</span>
              </label>
              <DentalToggle />
            </div>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelKeys')}</h2>
            <KeyHelp rows={keyRows} />
            <TouchHelp
              rows={[
                [t('touchTapDie'), t('touchTapDieAction')],
                [t('touchTapRow'), t('touchTapRowAction')],
              ]}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}

export default DicePokerGame;
