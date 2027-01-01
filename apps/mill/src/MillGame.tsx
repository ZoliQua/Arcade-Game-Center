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
  useDental,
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
import { Board, type PointFlags } from './components/Board';
import { DentalToggle } from './components/DentalToggle';
import { PieceView } from './components/PieceView';
import { Setup } from './components/Setup';
import { useAITurn } from './hooks/useAITurn';
import { MESSAGES, OPPONENT_KEY, REASON_KEY, SIDE_KEY } from './i18n';
import { opponent as otherSide, type Side } from './logic/board';
import { legalMoves, phaseOf, piecesOf, removable as removableOf } from './logic/game';
import { neighbourToward, pointName, type Direction } from './logic/layout';
import { initPlay, isAI, playReducer, statsSide } from './logic/play';
import { humanOutcome, MAX_SCORE, millScore } from './logic/scoring';
import { isMillSession, isSide, OPPONENTS, SESSION_SCHEMA, toSession, type MillSession, type Opponent } from './logic/session';
import { useRulesSections } from './rules';
import styles from './MillGame.module.css';

const GAME = 'mill' as const;
const PREF_KEY = 'mill.setup';
const DEFAULT_SETUP: { opponent: Opponent; human: Side } = { opponent: 'medium', human: 'light' };
/** Lets the last move show before the result card covers the board. */
export const RESULT_DELAY_MS = 800;
/** How long the "Mill!" banner stays up. */
export const MILL_BANNER_MS = 1500;

type Phase = 'idle' | 'live' | 'paused';
type Pending = { opponent: Opponent; human: Side } | 'restart';

const NONE: ReadonlySet<number> = new Set();
/** Where the keyboard cursor starts: the top middle of the outer square. */
const HOME_PT = 1;

const ARROWS: Record<string, Direction> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

function readSetup(): { opponent: Opponent; human: Side } {
  const v = readJSON<unknown>(PREF_KEY, null) as { opponent?: unknown; human?: unknown } | null;
  const opponent = OPPONENTS.includes(v?.opponent as Opponent) ? (v?.opponent as Opponent) : DEFAULT_SETUP.opponent;
  const human = isSide(v?.human) ? v.human : DEFAULT_SETUP.human;
  return { opponent, human };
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
 * one inside the card, keeps them; a point of the locked board never does.
 * (`:focus-visible` cannot tell: Chrome turns it on with the key press itself.)
 */
function keyStaysOnControl(target: EventTarget | null, overlayUp: boolean, clickFocused: EventTarget | null): boolean {
  if (!handlesActivationKeys(target)) return false;
  if (!overlayUp) return true;
  const el = target as HTMLElement;
  if (el.closest('.arc-overlay')) return true;
  // A point of the (locked) board never answers while a card is up, even with keyboard focus: the card takes it.
  if (el.closest('.arc-game__board')) return false;
  return target !== clickFocused;
}

/** Drops a click-focused control's focus, so the key's release cannot activate it as well (keyboard focus stays). */
function releaseFocus(target: EventTarget | null, clickFocused: EventTarget | null): void {
  if (target === clickFocused && handlesActivationKeys(target)) (target as HTMLElement).blur();
}

const onBoard = (board: (Side | null)[], side: Side) => board.reduce((n, c) => (c === side ? n + 1 : n), 0);

export function MillGame(props: ArcadeGameProps = {}) {
  const { embedded = false } = props;
  const t = useMessages(MESSAGES);
  const k = useKitMessages();
  const [lang] = useLang();
  const [dental] = useDental();
  const rulesSections = useRulesSections();
  const num = useCallback((n: number) => formatNumber(n, lang), [lang]);

  const restoredEnv = useRestoredSession<MillSession>(GAME, SESSION_SCHEMA, isMillSession);
  // A finished game is never resumed: it has already been recorded.
  const [boot] = useState(() => {
    const data = restoredEnv?.data;
    const usable = data && data.state.result === null ? data : null;
    const setup = usable ? { opponent: usable.opponent, human: usable.human } : readSetup();
    return { usable, play: initPlay(setup.opponent, setup.human, usable?.state) };
  });
  const restored = boot.usable;

  const [play, dispatch] = useReducer(playReducer, boot.play);
  const { game, opponent, human, resigned, rev } = play;
  const [phase, setPhase] = useState<Phase>(restored ? 'paused' : 'idle');
  const [welcomeBack, setWelcomeBack] = useState(restored !== null);
  const [runKey, setRunKey] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [hideResult, setHideResult] = useState(false);
  const [banner, setBanner] = useState(false);
  /** The piece picked up in the move phase, valid only for the revision it was picked in. */
  const [selection, setSelection] = useState<{ point: number; rev: number } | null>(null);
  const [focusPt, setFocusPt] = useState(HOME_PT);
  const [focusTick, setFocusTick] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const immersive = useImmersive(rootRef);

  const over = game.result !== null;
  const ai = isAI(opponent);
  const humanTurn = !ai || game.toMove === human;
  const inProgress = !over && phase !== 'idle';
  const interactive = phase === 'live' && !over && pending === null && !finishOpen && humanTurn;
  const running = phase === 'live' && !over && pending === null && !finishOpen;
  /** Nothing worth saving or confirming before the first move. */
  const started = game.lastMove !== null;

  const moves = useMemo(() => (interactive ? legalMoves(game) : []), [interactive, game]);
  const placing = phaseOf(game, game.toMove) === 'place';
  const selected = interactive && !placing && selection?.rev === rev ? selection.point : null;
  const movable = useMemo(() => (placing ? NONE : new Set(moves.map((m) => m.from!))), [moves, placing]);
  const legal = useMemo(() => {
    if (placing) return new Set(moves.map((m) => m.to));
    if (selected === null) return NONE;
    return new Set(moves.filter((m) => m.from === selected).map((m) => m.to));
  }, [moves, placing, selected]);
  const removableSet = useMemo(() => (interactive && game.pendingRemoval ? new Set(removableOf(game)) : NONE), [interactive, game]);

  const status: ArcadeStatus = phase === 'idle' ? 'idle' : over ? 'gameOver' : phase === 'paused' || pending ? 'paused' : 'running';
  const seconds = useRunTimer(running, runKey, runKey === 0 && restored ? (restoredEnv?.seconds ?? 0) : 0);

  const score = over
    ? millScore({ outcome: humanOutcome(game, statsSide(play), resigned), difficulty: ai ? opponent : null, kept: piecesOf(game, human) })
    : 0;

  const stats = useArcadeRun({
    gameId: GAME,
    status,
    score,
    seconds,
    runKey,
    outcome: () => humanOutcome(game, statsSide(play), resigned),
    ranked: ai,
    props,
  });

  const savedAt = useSessionAutosave({
    gameId: GAME,
    schema: SESSION_SCHEMA,
    // Nothing worth saving before the first move; a fresh or finished game drops the old save.
    enabled: (phase === 'live' || phase === 'paused') && !over && started,
    discard: phase === 'idle' || over || !started,
    data: toSession(opponent, human, game, seconds),
    seconds,
    score: 0,
  });

  const aiTakes = useAITurn(play, dispatch, running);
  // While the AI waits to remove a piece, that piece wears the same dashed ring a human sees.
  const markedSet = useMemo(() => (aiTakes === null ? removableSet : new Set([aiTakes])), [aiTakes, removableSet]);

  // A new mill gets the "Mill!" banner for a moment. The move is known by the state saved before it (the last
  // history entry), so a pause, a resume, a removal or a restored save of the same position never re-shows it.
  const moveId = game.history[game.history.length - 1] ?? null;
  const bannerShownFor = useRef<unknown>(boot.play.game.history[boot.play.game.history.length - 1] ?? null);
  useEffect(() => {
    if (running && game.millLine && bannerShownFor.current !== moveId) {
      bannerShownFor.current = moveId;
      setBanner(true);
    }
  }, [running, game.millLine, moveId]);
  useEffect(() => {
    if (!banner) return;
    const id = window.setTimeout(() => setBanner(false), MILL_BANNER_MS);
    return () => window.clearTimeout(id);
  }, [banner]);

  // ── Run lifecycle ──────────────────────────────────────────
  const start = useCallback((o: Opponent, h: Side) => {
    dispatch({ type: 'new', opponent: o, human: h });
    setPending(null);
    setWelcomeBack(false);
    setShowResult(false);
    setHideResult(false);
    setBanner(false);
    setSelection(null);
    setFocusPt(HOME_PT);
    setRunKey((n) => n + 1);
  }, []);

  const newGame = useCallback(() => {
    start(opponent, human);
    setPhase('live');
  }, [start, opponent, human]);

  const requestNew = useCallback(() => {
    if (inProgress && started) setPending('restart');
    else newGame();
  }, [inProgress, started, newGame]);

  const applySetup = useCallback(
    (o: Opponent, h: Side) => {
      writeJSON(PREF_KEY, { opponent: o, human: h });
      start(o, h);
      setPhase('idle');
    },
    [start],
  );

  const changeSetup = useCallback(
    (o: Opponent, h: Side) => {
      if (inProgress && started) setPending({ opponent: o, human: h });
      else applySetup(o, h);
    },
    [inProgress, started, applySetup],
  );

  const confirmPending = useCallback(() => {
    if (!pending) return;
    if (pending === 'restart') newGame();
    else applySetup(pending.opponent, pending.human);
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
    dispatch({ type: 'resign' });
    setShowResult(true);
  }, []);

  // Opening the rules pauses a live game; closing them leaves it paused.
  const onRulesOpen = useCallback((open: boolean) => {
    if (open) setPhase((p) => (p === 'live' ? 'paused' : p));
  }, []);

  const discardSave = useCallback(() => {
    clearSession(GAME);
    applySetup(opponent, human);
  }, [applySetup, opponent, human]);

  // The result card waits a moment so the last move is seen (a resignation shows at once).
  useEffect(() => {
    if (!over || resigned) return;
    const id = window.setTimeout(() => setShowResult(true), RESULT_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [over, resigned, runKey]);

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
  const pickPoint = useCallback(
    (pt: number) => {
      if (!interactive) return;
      setFocusPt(pt);
      if (game.pendingRemoval) {
        if (removableSet.has(pt)) dispatch({ type: 'remove', point: pt, rev });
        return;
      }
      if (placing) {
        if (legal.has(pt)) dispatch({ type: 'move', move: { from: null, to: pt }, rev });
        return;
      }
      if (selected !== null && legal.has(pt)) {
        dispatch({ type: 'move', move: { from: selected, to: pt }, rev });
        setSelection(null);
      } else if (movable.has(pt)) {
        setSelection(pt === selected ? null : { point: pt, rev });
      }
      // Anything else (an empty point out of reach, an opponent piece) does nothing.
    },
    [interactive, game.pendingRemoval, removableSet, placing, legal, selected, movable, rev],
  );

  const undo = useCallback(() => {
    if (interactive && opponent === 'easy' && !over) dispatch({ type: 'undo' });
  }, [interactive, opponent, over]);

  const primary = useCallback(() => {
    if (phase === 'idle') {
      setPhase('live');
      setWelcomeBack(false);
    } else if (over) newGame();
    else if (phase === 'paused') togglePause();
    else pickPoint(focusPt);
  }, [phase, over, newGame, togglePause, pickPoint, focusPt]);

  /** Whether an overlay card is up; set while rendering, read by the key handler. */
  const overlayUp = useRef(false);
  const api = useRef({ primary, togglePause, requestNew, confirmPending, cancelPending, pending, interactive, focusPt, undo, fullscreen: false, phase });
  api.current = { primary, togglePause, requestNew, confirmPending, cancelPending, pending, interactive, focusPt, undo, fullscreen: immersive.active, phase };

  // The element a pointer press focused (a click on a setup button or a point); a key press or keyboard focus clears it.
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
        setFocusPt(neighbourToward(a.focusPt, dir));
        setFocusTick((n) => n + 1);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (keyStaysOnControl(e.target, overlayUp.current, src.clickFocused)) return;
        e.preventDefault();
        releaseFocus(e.target, src.clickFocused);
        a.primary();
      } else if (isKey(e, ARCADE_KEYS.pause)) {
        e.preventDefault();
        if (e.key === 'Escape' && a.fullscreen && a.phase !== 'live') return;
        a.togglePause();
      } else if (isKey(e, ARCADE_KEYS.restart)) {
        a.requestNew();
      } else if (e.key === 'u' || e.key === 'U') {
        a.undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ── View ───────────────────────────────────────────────────
  const describe = useCallback(
    (pt: number, piece: Side | null, f: PointFlags) => {
      const what = [
        piece ? t(piece === 'light' ? (dental ? 'pieceLightDental' : 'pieceLight') : dental ? 'pieceDarkDental' : 'pieceDark') : t('pointEmpty'),
        f.selected && t('flagSelected'),
        f.movable && !f.selected && t('flagMovable'),
        f.legal && t('flagLegal'),
        f.removable && t('flagRemovable'),
        f.mill && t('flagMill'),
        f.last === 'from' && t('flagLastFrom'),
        f.last === 'to' && t('flagLastTo'),
      ].filter(Boolean);
      return t('pointLabel', { name: pointName(pt), what: what.join(', ') });
    },
    [t, dental],
  );

  const best = Math.max(stats.best, score);
  const newBest = over && score > 0 && score > stats.bestBeforeRun;
  const opponentName = t(OPPONENT_KEY[opponent]);
  const removing = game.pendingRemoval;

  let turnLabel: string | undefined;
  if (!over) {
    if (ai) turnLabel = humanTurn ? t(removing ? 'turnRemove' : 'turnYou') : t(removing ? 'turnAiRemove' : 'turnAi');
    else if (game.toMove === 'light') turnLabel = t(removing ? 'turnLightRemove' : 'turnLight');
    else turnLabel = t(removing ? 'turnDarkRemove' : 'turnDark');
  }

  const resultCard = (): { title: string; message: string } | null => {
    const r = game.result;
    if (!r) return null;
    let title: string;
    if (r.winner === null) title = t('resultDraw');
    else if (ai) title = r.winner === human ? t('resultWin') : t('resultLoss');
    else title = t(r.winner === 'light' ? 'resultLight' : 'resultDark');
    if (resigned && ai) title = k('finishedEarly');
    const loser = r.winner ? otherSide(r.winner) : game.toMove;
    const reason = resigned ? t('reasonResigned') : t(REASON_KEY[r.reason], { side: t(SIDE_KEY[loser]) });
    const tail = ai ? t(newBest ? 'resultRankedBest' : 'resultRanked', { score: num(score), best: num(best) }) : t('resultUnranked');
    return { title, message: `${reason} ${tail}` };
  };

  // The line under the board: the mill banner and the removal prompt are a live region; at game over it names
  // the result at once (the card follows a moment later) outside the live region, so screen readers hear the
  // result once, from the card.
  const removeHint = !over && removing && humanTurn && phase === 'live' ? turnLabel : '';
  const liveNotice = over ? '' : [banner && t('millBanner'), removeHint].filter(Boolean).join(' ');
  const resultNotice = over ? (resultCard()?.title ?? '') : '';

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
      message: ai ? t(human === 'light' ? 'idleBodyLight' : 'idleBodyDark', { opponent: opponentName }) : t('idleBodyPvp'),
      actions: [{ label: k('start'), onClick: primary, primary: true, kbd: 'Space' }],
    };
  } else if (over) {
    const card = resultCard();
    if (card && showResult && !hideResult) {
      overlay = {
        ...card,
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
          message: t('welcomeBody', { opponent: opponentName }),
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
  overlayUp.current = overlay !== null;

  const keyRows: [string, string][] = [
    ['← ↑ → ↓', t('keyMove')],
    ['Space Enter', t('keyPlay')],
    ['Esc P', t('keyPause')],
    ['U', t('keyUndo')],
    ['R', t('keyNew')],
  ];
  const note = ai ? t('noteAi', { max: num(MAX_SCORE) }) : t('notePvp');
  const sideCount = (side: Side, n: number) => (
    <span className={styles.count} data-side={side}>
      <PieceView side={side} className={styles.countIcon} />
      <span className={styles.sr}>{t(SIDE_KEY[side])}: </span>
      {num(n)}
    </span>
  );
  const pair = (light: number, dark: number) => (
    <>
      {sideCount('light', light)}
      <span className={styles.sep} aria-hidden="true">
        –
      </span>
      {sideCount('dark', dark)}
    </>
  );

  return (
    <div ref={rootRef} className={`arc-game ${styles.game}`} style={{ '--game-color': 'var(--game-mill)' } as CSSProperties}>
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
        statusLabel={status === 'running' ? turnLabel : undefined}
        items={[
          { label: k('score'), value: num(score) },
          { label: t('statBest'), value: num(best), highlight: newBest },
          { label: t('statInHand'), value: pair(game.inHand.light, game.inHand.dark) },
          { label: t('statOnBoard'), value: pair(onBoard(game.board, 'light'), onBoard(game.board, 'dark')) },
          { label: k('time'), value: formatClock(seconds) },
        ]}
      />

      <div className={styles.layout}>
        <div className={styles.boardCol}>
          <div className={`arc-game__board arc-board-tap ${styles.boardWrap}`} data-testid="mill-frame">
            <Board
              board={game.board}
              legal={legal}
              movable={movable}
              selected={selected}
              removable={markedSet}
              last={game.lastMove}
              millLine={game.millLine}
              focusPt={focusPt}
              focusTick={focusTick}
              interactive={interactive}
              label={t('boardLabel')}
              describe={describe}
              onPick={pickPoint}
            />
            {banner && !over && (
              <div className={styles.banner} aria-hidden="true" data-testid="mill-banner">
                {t('millBanner')}
              </div>
            )}
            {overlay && <GameOverlay {...overlay} />}
          </div>
          <p className={styles.notice} data-testid="mill-notice">
            <span role="status" aria-live="polite" data-testid="mill-live">
              {liveNotice}
            </span>
            {resultNotice && <span data-testid="mill-result-line">{resultNotice}</span>}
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
              {opponent === 'easy' && (
                <button type="button" className="arc-btn" onClick={undo} disabled={!interactive || play.past.length === 0}>
                  {t('undo')}
                </button>
              )}
              <FinishButton score={score} visible={inProgress} onFinish={finishEarly} onOpenChange={setFinishOpen} />
              <FullscreenButton immersive={immersive} />
            </div>
            <div className={styles.save}>
              <SaveBadge savedAt={phase !== 'idle' && !over ? savedAt : null} onDiscard={discardSave} />
            </div>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelSetup')}</h2>
            <Setup opponent={opponent} human={human} onChange={changeSetup} disabled={pending !== null} />
            <p className={styles.note}>{note}</p>
            {dental && <p className={styles.note}>{t('noteDental')}</p>}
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

export default MillGame;
