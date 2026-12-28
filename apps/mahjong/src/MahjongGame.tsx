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
import { Board, type TileFlags } from './components/Board';
import { DentalToggle } from './components/DentalToggle';
import { faceName } from './components/faces';
import { Setup } from './components/Setup';
import { LAYOUT_KEY, MESSAGES } from './i18n';
import { readBest, recordBest, type BestMap } from './logic/best';
import { moveFocus, nearestTile, type Dir } from './logic/focus';
import { layoutById, LAYOUTS, type LayoutId } from './logic/layouts';
import { cleared, freeTiles, hint, movesLeft, newPlay, remaining, select, shuffle, undo, withHint, type PlayState } from './logic/play';
import { COSTS, mahjongScore, maxScoreFor } from './logic/scoring';
import { fromSession, isMahjongSession, SESSION_SCHEMA, toSession, type MahjongSession } from './logic/session';
import { useRulesSections } from './rules';
import styles from './MahjongGame.module.css';

const GAME = 'mahjong' as const;
const PREF_KEY = 'mahjong.setup';
const DEFAULT_LAYOUT: LayoutId = 'turtle';
/** Lets the last pair show before the result card covers the board. */
export const RESULT_DELAY_MS = 800;

type Phase = 'idle' | 'live' | 'paused';
type Pending = { layout: LayoutId } | 'restart';
type Prefs = { layout: LayoutId; showFree: boolean };

const ARROWS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const NONE: ReadonlySet<number> = new Set();

const randomSeed = (): number => Math.floor(Math.random() * 0x100000000);
const isLayoutId = (v: unknown): v is LayoutId => LAYOUTS.some((l) => l.id === v);

function readPrefs(): Prefs {
  const v = readJSON<unknown>(PREF_KEY, null) as { layout?: unknown; showFree?: unknown } | null;
  return { layout: isLayoutId(v?.layout) ? v.layout : DEFAULT_LAYOUT, showFree: v?.showFree === true };
}

type Action = { type: 'new'; layout: LayoutId; seed: number } | { type: 'pick'; id: number } | { type: 'undo' } | { type: 'hint' } | { type: 'shuffle'; seed: number };

function reducer(state: PlayState, action: Action): PlayState {
  switch (action.type) {
    case 'new':
      return newPlay(action.layout, action.seed);
    case 'pick':
      return select(state, action.id);
    case 'undo':
      return undo(state);
    case 'hint':
      return withHint(state);
    case 'shuffle':
      return shuffle(state, action.seed);
  }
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
 * one inside the card, keeps them; a tile of the locked board never does.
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

export function MahjongGame(props: ArcadeGameProps = {}) {
  const { embedded = false } = props;
  const t = useMessages(MESSAGES);
  const k = useKitMessages();
  const [lang] = useLang();
  const num = useCallback((n: number) => formatNumber(n, lang), [lang]);
  const [dental] = useDental();
  const rulesSections = useRulesSections();

  const restoredEnv = useRestoredSession<MahjongSession>(GAME, SESSION_SCHEMA, isMahjongSession);
  // A finished game is never resumed: it has already been recorded.
  const [boot] = useState(() => {
    const data = restoredEnv?.data;
    const usable = data && data.play.removed.length < data.play.tiles.length ? data : null;
    const prefs = readPrefs();
    return { usable, prefs, play: usable ? fromSession(usable) : newPlay(prefs.layout, randomSeed()) };
  });
  const restored = boot.usable;

  const [play, dispatch] = useReducer(reducer, boot.play);
  const [showFree, setShowFree] = useState(boot.prefs.showFree);
  const [phase, setPhase] = useState<Phase>(restored ? 'paused' : 'idle');
  const [welcomeBack, setWelcomeBack] = useState(restored !== null);
  const [runKey, setRunKey] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [hideResult, setHideResult] = useState(false);
  const [hintPair, setHintPair] = useState<[number, number] | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [bestMap, setBestMap] = useState<BestMap>(readBest);
  const [newBest, setNewBest] = useState(false);
  const anchor = useRef<{ x: number; y: number; z: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  // The control that opened "Start over?" is disabled while the card waits, so its focus would drop to the page:
  // the card's confirm button takes it, and Cancel gives it back to that control.
  const confirmFocus = useRef<{ trigger: HTMLElement | null; moved: boolean; restore: boolean }>({ trigger: null, moved: false, restore: false });
  const askConfirm = useCallback((p: Pending) => {
    const active = document.activeElement;
    confirmFocus.current = { trigger: active instanceof HTMLElement && active !== document.body ? active : null, moved: false, restore: false };
    setPending(p);
  }, []);
  const immersive = useImmersive(rootRef);

  const layout = layoutById(play.layoutId);
  const layoutName = t(LAYOUT_KEY[play.layoutId]);
  const total = play.tiles.length;
  const isCleared = cleared(play);
  const over = isCleared || finished;
  const progress = play.removed.length > 0 || play.shuffles > 0 || play.hints > 0;
  const inProgress = !over && phase !== 'idle';
  const interactive = phase === 'live' && !over && pending === null && !finishOpen;
  const running = interactive;

  const left = useMemo(() => remaining(play), [play]);
  const freeArr = useMemo(() => freeTiles(play), [play]);
  const free = useMemo(() => new Set(freeArr.map((x) => x.id)), [freeArr]);
  const pairsFree = useMemo(() => movesLeft(play), [play]);
  const stuck = interactive && left.length > 0 && pairsFree === 0;

  // The keyboard cursor: the last tile used while it is still free, else the free tile nearest to where play was.
  const cursorId = useMemo(() => {
    if (cursor !== null && free.has(cursor)) return cursor;
    const where = anchor.current ?? { x: layoutById(play.layoutId).slots.reduce((m, s) => Math.max(m, s.x), 0) / 2, y: layoutById(play.layoutId).slots.reduce((m, s) => Math.max(m, s.y), 0) / 2, z: 0 };
    return nearestTile(freeArr, where);
  }, [cursor, free, freeArr, play.layoutId]);

  const status: ArcadeStatus = phase === 'idle' ? 'idle' : over ? 'gameOver' : phase === 'paused' || pending ? 'paused' : 'running';
  const seconds = useRunTimer(running, runKey, runKey === 0 && restored ? (restoredEnv?.seconds ?? 0) : 0);

  const score = mahjongScore({ tiles: total, pairs: play.pairs, seconds, par: layout.par, hints: play.hints, shuffles: play.shuffles, cleared: isCleared });

  useArcadeRun({
    gameId: GAME,
    status,
    score,
    seconds,
    runKey,
    outcome: () => (isCleared ? 'win' : 'finished'),
    props,
  });

  const savedData = useMemo(() => toSession(play, seconds), [play, seconds]);
  const savedAt = useSessionAutosave({
    gameId: GAME,
    schema: SESSION_SCHEMA,
    // Nothing worth saving before the first pair; a fresh or finished game drops the old save.
    enabled: (phase === 'live' || phase === 'paused') && !over && progress,
    discard: phase === 'idle' || over || !progress,
    data: savedData,
    seconds,
    score: 0,
  });

  // The best score of each layout is kept apart from the kit's overall best.
  const recordedRun = useRef<number | null>(null);
  useEffect(() => {
    if (!over || recordedRun.current === runKey) return;
    recordedRun.current = runKey;
    setNewBest(recordBest(play.layoutId, score));
    setBestMap(readBest());
  }, [over, runKey, play.layoutId, score]);

  // A hint stays until the board changes under it.
  useEffect(() => setHintPair(null), [play.removed, play.shuffles, play.layoutId, play.seed]);

  // ── Run lifecycle ──────────────────────────────────────────
  const start = useCallback((id: LayoutId) => {
    dispatch({ type: 'new', layout: id, seed: randomSeed() });
    setPending(null);
    setWelcomeBack(false);
    setFinished(false);
    setShowResult(false);
    setHideResult(false);
    setNewBest(false);
    setHintPair(null);
    setCursor(null);
    anchor.current = null;
    setRunKey((n) => n + 1);
  }, []);

  const newGame = useCallback(() => {
    start(play.layoutId);
    setPhase('live');
  }, [start, play.layoutId]);

  const requestNew = useCallback(() => {
    if (inProgress && progress) askConfirm('restart');
    else newGame();
  }, [inProgress, progress, newGame, askConfirm]);

  const applyLayout = useCallback(
    (id: LayoutId) => {
      writeJSON(PREF_KEY, { layout: id, showFree });
      start(id);
      setPhase('idle');
    },
    [start, showFree],
  );

  const changeLayout = useCallback(
    (id: LayoutId) => {
      if (inProgress && progress) askConfirm({ layout: id });
      else applyLayout(id);
    },
    [inProgress, progress, applyLayout, askConfirm],
  );

  const confirmPending = useCallback(() => {
    if (!pending) return;
    if (pending === 'restart') newGame();
    else applyLayout(pending.layout);
  }, [pending, newGame, applyLayout]);

  const cancelPending = useCallback(() => {
    confirmFocus.current.restore = true;
    setPending(null);
  }, []);
  const pendingOpen = pending !== null;
  useEffect(() => {
    const cf = confirmFocus.current;
    if (pendingOpen) {
      const active = document.activeElement as HTMLElement | null;
      const dropped = !active || active === document.body || (active as HTMLButtonElement).disabled === true;
      if (!dropped) return;
      const yes = rootRef.current?.querySelector<HTMLButtonElement>('.arc-overlay .arc-btn--primary');
      if (yes) {
        yes.focus();
        cf.moved = true;
      }
      return;
    }
    const { trigger, moved, restore } = cf;
    cf.trigger = null;
    cf.moved = false;
    cf.restore = false;
    if (moved && restore && trigger?.isConnected && !(trigger as HTMLButtonElement).disabled) trigger.focus();
  }, [pendingOpen]);

  const toggleShowFree = useCallback(
    (on: boolean) => {
      setShowFree(on);
      writeJSON(PREF_KEY, { layout: play.layoutId, showFree: on });
    },
    [play.layoutId],
  );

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

  const discardSave = useCallback(() => {
    clearSession(GAME);
    applyLayout(play.layoutId);
  }, [applyLayout, play.layoutId]);

  // The result card waits a moment so the last pair is seen (finishing early shows it at once).
  useEffect(() => {
    if (!isCleared || finished) return;
    const id = window.setTimeout(() => setShowResult(true), RESULT_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [isCleared, finished, runKey]);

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
  const pickTile = useCallback(
    (id: number) => {
      if (!interactive) return;
      const tile = play.tiles.find((x) => x.id === id);
      if (!tile) return;
      anchor.current = tile.slot;
      setCursor(id);
      // A tile that had keyboard focus vanishes with its pair: the cursor takes the focus over.
      const active = document.activeElement;
      if (active && active !== document.body && rootRef.current?.contains(active)) setFocusTick((n) => n + 1);
      dispatch({ type: 'pick', id });
    },
    [interactive, play.tiles],
  );

  const doUndo = useCallback(() => {
    if (interactive && play.history.length > 0) dispatch({ type: 'undo' });
  }, [interactive, play.history.length]);

  const doHint = useCallback(() => {
    if (!interactive || hintPair) return;
    const pair = hint(play);
    if (!pair) return;
    dispatch({ type: 'hint' });
    setHintPair(pair);
  }, [interactive, hintPair, play]);

  const doShuffle = useCallback(() => {
    if (interactive && left.length >= 2) dispatch({ type: 'shuffle', seed: randomSeed() });
  }, [interactive, left.length]);

  const primary = useCallback(() => {
    if (phase === 'idle') {
      setPhase('live');
      setWelcomeBack(false);
    } else if (over) newGame();
    else if (phase === 'paused') togglePause();
    else if (cursorId !== null) pickTile(cursorId);
  }, [phase, over, newGame, togglePause, pickTile, cursorId]);

  const moveCursor = useCallback(
    (dir: Dir) => {
      if (cursorId === null) return;
      const next = moveFocus(freeArr, cursorId, dir);
      const tile = freeArr.find((x) => x.id === next);
      if (tile) anchor.current = tile.slot;
      setCursor(next);
      setFocusTick((n) => n + 1);
    },
    [cursorId, freeArr],
  );

  const api = useRef({ primary, togglePause, requestNew, confirmPending, cancelPending, pending, interactive, moveCursor, doUndo, doHint, doShuffle, fullscreen: false, phase, overlayUp: false });
  api.current = { primary, togglePause, requestNew, confirmPending, cancelPending, pending, interactive, moveCursor, doUndo, doHint, doShuffle, fullscreen: immersive.active, phase, overlayUp: false };

  // The element a pointer press focused (a click on a setup button or a tile); a key press or keyboard focus clears it.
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
      const dir = ARROWS[e.key];
      if (dir) {
        if (!a.interactive) return;
        e.preventDefault();
        a.moveCursor(dir);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (keyStaysOnControl(e.target, a.overlayUp, src.clickFocused)) return;
        e.preventDefault();
        releaseFocus(e.target, src.clickFocused);
        a.primary();
      } else if (isKey(e, ARCADE_KEYS.pause)) {
        e.preventDefault();
        if (e.key === 'Escape' && a.fullscreen && a.phase !== 'live') return;
        a.togglePause();
      } else if (isKey(e, ARCADE_KEYS.restart)) {
        a.requestNew();
      } else if (e.key === 'h' || e.key === 'H') {
        a.doHint();
      } else if (e.key === 'z' || e.key === 'Z') {
        a.doUndo();
      } else if (e.key === 's' || e.key === 'S') {
        a.doShuffle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Opening the rules pauses a live game; closing them leaves it paused.
  const onRulesOpen = useCallback((open: boolean) => {
    if (open) setPhase((p) => (p === 'live' ? 'paused' : p));
  }, []);

  // ── View ───────────────────────────────────────────────────
  const describe = useCallback(
    (tile: { face: PlayState['tiles'][number]['face'] }, f: TileFlags) => {
      const state = [f.free ? t('tileFree') : t('tileBlocked'), f.selected && t('tileSelected'), f.hint && t('tileHint')].filter(Boolean).join(', ');
      return t('tileLabel', { face: faceName(tile.face, lang, dental), state });
    },
    [t, lang, dental],
  );

  const best = Math.max(bestMap[play.layoutId], over ? score : 0);
  const hintIds = useMemo(() => (hintPair ? new Set<number>(hintPair) : NONE), [hintPair]);
  const hintText = hintPair
    ? t('hintShown', { a: faceName(play.tiles[hintPair[0]]!.face, lang, dental), b: faceName(play.tiles[hintPair[1]]!.face, lang, dental) })
    : '';

  const rankText = t(newBest ? 'resultRankedBest' : 'resultRanked', { score: num(score), best: num(best) });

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
      message: t('idleBody', { layout: layoutName, tiles: num(total) }),
      actions: [{ label: k('start'), onClick: primary, primary: true, kbd: 'Space' }],
    };
  } else if (over) {
    if (showResult && !hideResult) {
      const title = isCleared && !finished ? t('resultWin') : k('finishedEarly');
      const reason = isCleared && !finished ? t('reasonCleared', { tiles: num(total), time: formatClock(seconds) }) : t('reasonFinished', { left: num(left.length) });
      overlay = {
        title,
        message: `${reason} ${rankText}`,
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
          message: t('welcomeBody', { layout: layoutName, tiles: num(left.length) }),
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
    ['Space Enter', t('keySelect')],
    ['H', t('keyHint')],
    ['Z', t('keyUndo')],
    ['S', t('keyShuffle')],
    ['Esc P', t('keyPause')],
    ['R', t('keyNew')],
  ];

  return (
    <div ref={rootRef} className={`arc-game ${styles.game}`} style={{ '--game-color': 'var(--game-mahjong)' } as CSSProperties}>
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
          { label: t('statBest'), value: num(best), highlight: newBest },
          { label: t('statTiles'), value: num(left.length) },
          { label: t('statMoves'), value: num(pairsFree) },
          { label: k('time'), value: formatClock(seconds) },
        ]}
      />

      <div className={styles.layout}>
        <div className={styles.boardCol}>
          <div className={`arc-game__board arc-board-tap ${styles.boardWrap}`} data-testid="mahjong-frame" data-dental={dental ? 'true' : 'false'}>
            <Board
              layoutId={play.layoutId}
              tiles={left}
              free={free}
              selected={play.selected}
              hint={hintIds}
              showFree={showFree}
              cursor={cursorId}
              focusTick={focusTick}
              interactive={interactive}
              hidden={phase === 'paused' && !over}
              lang={lang}
              dental={dental}
              label={t('boardLabel', { layout: layoutName, tiles: num(left.length) })}
              describe={describe}
              onPick={pickTile}
            />
            {overlay && <GameOverlay {...overlay} />}
          </div>
          <p className={styles.notice} role="status" aria-live="polite" data-testid="mahjong-hint">
            {hintText}
          </p>
          {stuck && (
            <div className={styles.stuck} role="alert" data-testid="mahjong-stuck">
              <p className={styles.stuckTitle}>{t('noMoves')}</p>
              <p className={styles.stuckBody}>{t('noMovesBody', { n: COSTS.shuffle })}</p>
              <div className={styles.stuckActions}>
                <button type="button" className="arc-btn arc-btn--primary" onClick={doShuffle}>
                  {t('noMovesShuffle')}
                </button>
                <button type="button" className="arc-btn" onClick={finishEarly}>
                  {t('noMovesEnd')}
                </button>
              </div>
            </div>
          )}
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
              <button type="button" className="arc-btn" onClick={doUndo} disabled={!interactive || play.history.length === 0}>
                {t('undo')}
              </button>
              <button type="button" className="arc-btn" onClick={doHint} disabled={!interactive || pairsFree === 0 || hintPair !== null}>
                {t('hintButton', { n: COSTS.hint })}
              </button>
              <button type="button" className="arc-btn" onClick={doShuffle} disabled={!interactive || left.length < 2}>
                {t('shuffleButton', { n: COSTS.shuffle })}
              </button>
              <RulesButton sections={rulesSections} gameId={GAME} onOpenChange={onRulesOpen} hotkey={false} />
              <FinishButton score={score} visible={inProgress} onFinish={finishEarly} onOpenChange={setFinishOpen} />
              <FullscreenButton immersive={immersive} />
            </div>
            <div className={styles.save}>
              <SaveBadge savedAt={phase !== 'idle' && !over ? savedAt : null} onDiscard={discardSave} />
            </div>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelLayout')}</h2>
            <Setup layout={play.layoutId} onChange={changeLayout} disabled={pending !== null} />
            {dental && <p className={styles.note}>{t('noteDental')}</p>}
            <p className={styles.note}>{t('noteScore', { par: formatClock(layout.par), hint: COSTS.hint, shuffle: COSTS.shuffle, max: num(maxScoreFor(total)) })}</p>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelAids')}</h2>
            <div className={styles.settings}>
              <label className="arc-field" title={t('showFreeDesc')}>
                <input type="checkbox" checked={showFree} onChange={(e) => toggleShowFree(e.currentTarget.checked)} />
                <span>
                  {t('showFree')}
                  <small style={{ display: 'block', opacity: 0.7, fontSize: 11 }}>{t('showFreeDesc')}</small>
                </span>
              </label>
            </div>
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
            <TouchHelp rows={[[t('touchTap'), t('touchTapAction')]]} />
          </section>
        </aside>
      </div>
    </div>
  );
}

export default MahjongGame;
