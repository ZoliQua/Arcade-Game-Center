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
import { Board } from './components/Board';
import { DentalToggle } from './components/DentalToggle';
import { Setup } from './components/Setup';
import { useAITurn } from './hooks/useAITurn';
import { MESSAGES, OPPONENT_KEY, VARIANT_KEY, type DamaMessageKey } from './i18n';
import { acceptsDraw } from './logic/ai';
import { toRC } from './logic/board';
import { moveFocus, type Direction } from './logic/focus';
import { initPlay, isAI, playReducer, type PlayAction } from './logic/play';
import { legalMoves } from './logic/moves';
import { damaScore, humanOutcome, MAX_SCORE, startPieces } from './logic/scoring';
import { chosenOf, collapseMoves, movableSquares, pick, targetsOf, type Notice, type Selection } from './logic/select';
import { isDamaSession, OPPONENTS, SESSION_SCHEMA, toSession, type DamaSession, type Opponent } from './logic/session';
import type { Piece, Variant } from './logic/types';
import { useRulesSections } from './rules';
import styles from './DamaGame.module.css';

const GAME = 'dama' as const;
const PREF_KEY = 'dama.setup';
const DEFAULT_SETUP: { variant: Variant; opponent: Opponent } = { variant: 'hu8', opponent: 'medium' };
/** Lets the last move show before the result card covers the board. */
export const RESULT_DELAY_MS = 800;

type Phase = 'idle' | 'live' | 'paused';
type Pending = { variant: Variant; opponent: Opponent } | 'restart';

const PIECE_KEY: Record<'white' | 'black', Record<'man' | 'king', [DamaMessageKey, DamaMessageKey]>> = {
  white: { man: ['cellWhiteMan', 'cellWhiteManDental'], king: ['cellWhiteKing', 'cellWhiteKingDental'] },
  black: { man: ['cellBlackMan', 'cellBlackManDental'], king: ['cellBlackKing', 'cellBlackKingDental'] },
};

const NONE: ReadonlySet<number> = new Set();
/** Where the keyboard cursor starts: a white man in the bottom-left corner. */
const homeSq = (v: Variant) => (v === 'hu8' ? 20 : 30);

const ARROWS: Record<string, Direction> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const NOTICE_KEY: Record<Notice | 'drawDeclined', DamaMessageKey> = {
  mustCapture: 'noticeMustCapture',
  blocked: 'noticeBlocked',
  drawDeclined: 'noticeDrawDeclined',
};

function readSetup(): { variant: Variant; opponent: Opponent } {
  const v = readJSON<unknown>(PREF_KEY, null) as { variant?: unknown; opponent?: unknown } | null;
  const variant = v?.variant === 'hu8' || v?.variant === 'intl10' ? v.variant : DEFAULT_SETUP.variant;
  const opponent = OPPONENTS.includes(v?.opponent as Opponent) ? (v?.opponent as Opponent) : DEFAULT_SETUP.opponent;
  return { variant, opponent };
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

export function DamaGame(props: ArcadeGameProps = {}) {
  const { embedded = false } = props;
  const t = useMessages(MESSAGES);
  const k = useKitMessages();
  const [lang] = useLang();
  const [dental] = useDental();
  const rulesSections = useRulesSections();
  const num = useCallback((n: number) => formatNumber(n, lang), [lang]);

  const restoredEnv = useRestoredSession<DamaSession>(GAME, SESSION_SCHEMA, isDamaSession);
  // A finished game is never resumed: it has already been recorded.
  const [boot] = useState(() => {
    const data = restoredEnv?.data;
    const usable = data && data.state.result === null ? data : null;
    const setup = usable ? { variant: usable.variant, opponent: usable.opponent } : readSetup();
    return { usable, play: initPlay(setup.variant, setup.opponent, usable?.state) };
  });
  const restored = boot.usable;

  const [play, dispatch] = useReducer(playReducer, boot.play);
  const { game, variant, opponent } = play;
  const [phase, setPhase] = useState<Phase>(restored ? 'paused' : 'idle');
  const [welcomeBack, setWelcomeBack] = useState(restored !== null);
  const [runKey, setRunKey] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [hideResult, setHideResult] = useState(false);
  const [notice, setNotice] = useState<Notice | 'drawDeclined' | null>(null);
  const [selState, setSelState] = useState<{ game: typeof game; sel: Selection }>({ game, sel: null });
  const [focusSq, setFocusSq] = useState(() => homeSq(variant));
  const [focusTick, setFocusTick] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const immersive = useImmersive(rootRef);

  const over = game.result !== null;
  const ai = isAI(opponent);
  const humanTurn = !ai || game.toMove === 'white';
  const inProgress = !over && phase !== 'idle';
  const interactive = phase === 'live' && !over && pending === null && !finishOpen && humanTurn;
  const running = phase === 'live' && !over && pending === null && !finishOpen;
  const sel = selState.game === game ? selState.sel : null;

  const moves = useMemo(() => (over ? [] : collapseMoves(legalMoves(game.board, game.toMove))), [game, over]);
  const movable = useMemo(() => movableSquares(moves), [moves]);
  const mustCapture = moves.length > 0 && moves[0]!.captures.length > 0;
  const must = useMemo(() => (mustCapture ? movable : new Set<number>()), [mustCapture, movable]);
  const targets = useMemo(() => new Set(targetsOf(sel)), [sel]);
  const steps = useMemo(() => new Set(chosenOf(sel)), [sel]);

  const status: ArcadeStatus = phase === 'idle' ? 'idle' : over ? 'gameOver' : phase === 'paused' || pending ? 'paused' : 'running';
  const seconds = useRunTimer(running, runKey, runKey === 0 && restored ? (restoredEnv?.seconds ?? 0) : 0);

  const white = game.board.squares.filter((p) => p?.side === 'white').length;
  const black = game.board.squares.filter((p) => p?.side === 'black').length;
  const score = over
    ? damaScore({
        outcome: humanOutcome(game),
        difficulty: ai ? opponent : null,
        variant,
        piecesLeft: white,
        startPieces: startPieces(variant),
      })
    : 0;

  const stats = useArcadeRun({
    gameId: GAME,
    status,
    score,
    seconds,
    runKey,
    outcome: () => humanOutcome(game),
    ranked: ai,
    props,
  });

  const moveCount = game.history.length - 1;
  const savedAt = useSessionAutosave({
    gameId: GAME,
    schema: SESSION_SCHEMA,
    // Nothing worth saving before the first move; a fresh or finished game drops the old save.
    enabled: (phase === 'live' || phase === 'paused') && !over && moveCount > 0,
    discard: phase === 'idle' || over || moveCount === 0,
    data: toSession(variant, opponent, game, seconds),
    seconds,
    score: 0,
  });

  useAITurn(play, dispatch, running);

  // ── Run lifecycle ──────────────────────────────────────────
  const start = useCallback((v: Variant, o: Opponent) => {
    dispatch({ type: 'new', variant: v, opponent: o });
    setPending(null);
    setWelcomeBack(false);
    setShowResult(false);
    setHideResult(false);
    setNotice(null);
    setFocusSq(homeSq(v));
    setRunKey((n) => n + 1);
  }, []);

  const newGame = useCallback(() => {
    start(variant, opponent);
    setPhase('live');
  }, [start, variant, opponent]);

  const requestNew = useCallback(() => {
    if (inProgress && moveCount > 0) setPending('restart');
    else newGame();
  }, [inProgress, moveCount, newGame]);

  const applySetup = useCallback(
    (v: Variant, o: Opponent) => {
      writeJSON(PREF_KEY, { variant: v, opponent: o });
      start(v, o);
      setPhase('idle');
    },
    [start],
  );

  const changeSetup = useCallback(
    (v: Variant, o: Opponent) => {
      if (inProgress && moveCount > 0) setPending({ variant: v, opponent: o });
      else applySetup(v, o);
    },
    [inProgress, moveCount, applySetup],
  );

  const confirmPending = useCallback(() => {
    if (!pending) return;
    if (pending === 'restart') newGame();
    else applySetup(pending.variant, pending.opponent);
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
    applySetup(variant, opponent);
  }, [applySetup, variant, opponent]);

  // The result card waits a moment so the last move is seen (a resignation shows at once).
  useEffect(() => {
    if (!over || game.result?.reason === 'resigned') return;
    const id = window.setTimeout(() => setShowResult(true), RESULT_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [over, game.result?.reason, runKey]);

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
  const submit = useCallback(
    (action: PlayAction) => {
      dispatch(action);
      setNotice(null);
    },
    [],
  );

  const pickSquare = useCallback(
    (sq: number) => {
      if (!interactive) return;
      setFocusSq(sq);
      const r = pick(moves, sel, sq, game.board, game.toMove);
      setSelState({ game, sel: r.selection });
      setNotice(r.notice);
      if (r.move) submit({ type: 'move', move: r.move, at: game.history.length });
    },
    [interactive, moves, sel, game, submit],
  );

  const dragSquare = useCallback(
    (from: number, to: number) => {
      if (!interactive) return;
      const first = pick(moves, null, from, game.board, game.toMove);
      if (!first.selection) return;
      const second = pick(moves, first.selection, to, game.board, game.toMove);
      setFocusSq(to);
      setSelState({ game, sel: second.selection ?? (second.move ? null : first.selection) });
      setNotice(null);
      if (second.move) submit({ type: 'move', move: second.move, at: game.history.length });
    },
    [interactive, moves, game, submit],
  );

  const undo = useCallback(() => {
    if (interactive && opponent === 'easy' && !over) submit({ type: 'undo' });
  }, [interactive, opponent, over, submit]);

  const offerDraw = useCallback(() => {
    if (!interactive || !ai) return;
    if (acceptsDraw(game, 'black')) {
      submit({ type: 'agree' });
    } else setNotice('drawDeclined');
  }, [interactive, ai, game, submit]);

  const primary = useCallback(() => {
    if (phase === 'idle') {
      setPhase('live');
      setWelcomeBack(false);
    } else if (over) newGame();
    else if (phase === 'paused') togglePause();
    else pickSquare(focusSq);
  }, [phase, over, newGame, togglePause, pickSquare, focusSq]);

  const cancelSelection = useCallback(() => setSelState({ game, sel: null }), [game]);

  const api = useRef({ primary, togglePause, requestNew, confirmPending, cancelPending, pending, interactive, focusSq, undo, offerDraw, sel, cancelSelection, size: game.board.size, fullscreen: false, phase, overlayUp: false });
  api.current = { primary, togglePause, requestNew, confirmPending, cancelPending, pending, interactive, focusSq, undo, offerDraw, sel, cancelSelection, size: game.board.size, fullscreen: immersive.active, phase, overlayUp: false };

  // The element a pointer press focused (a click on a setup button or a square); a key press or keyboard focus clears it.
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
        setFocusSq(moveFocus(a.size, a.focusSq, dir));
        setFocusTick((n) => n + 1);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (keyStaysOnControl(e.target, a.overlayUp, src.clickFocused)) return;
        e.preventDefault();
        releaseFocus(e.target, src.clickFocused);
        a.primary();
      } else if (isKey(e, ARCADE_KEYS.pause)) {
        e.preventDefault();
        if (e.key === 'Escape' && a.sel) a.cancelSelection();
        else if (e.key === 'Escape' && a.fullscreen && a.phase !== 'live') return;
        else a.togglePause();
      } else if (isKey(e, ARCADE_KEYS.restart)) {
        a.requestNew();
      } else if (e.key === 'u' || e.key === 'U') {
        a.undo();
      } else if (e.key === 'd' || e.key === 'D') {
        a.offerDraw();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ── View ───────────────────────────────────────────────────
  const describe = useCallback(
    (sq: number, piece: Piece | null, f: { selected: boolean; target: boolean; step: boolean; must: boolean; last: boolean }) => {
      const { r, c } = toRC(game.board.size, sq);
      const what = [
        piece
          ? t(PIECE_KEY[piece.side][piece.king ? 'king' : 'man'][dental ? 1 : 0])
          : t('cellEmpty'),
        f.selected && t('cellSelected'),
        f.target && t('cellTarget'),
        f.step && t('cellStep'),
        f.must && t('cellMust'),
        f.last && t('cellLast'),
      ].filter(Boolean);
      return t('cellLabel', { r: r + 1, c: c + 1, what: what.join(', ') });
    },
    [t, dental, game.board.size],
  );

  const best = Math.max(stats.best, score);
  const newBest = over && score > 0 && score > stats.bestBeforeRun;
  const variantName = t(VARIANT_KEY[variant]);
  const opponentName = t(OPPONENT_KEY[opponent]);
  const modeVars = { variant: variantName, opponent: opponentName };

  const turnLabel = over
    ? undefined
    : ai
      ? t(humanTurn ? 'turnYou' : 'turnAi')
      : t(game.toMove === 'white' ? 'turnWhite' : 'turnBlack');

  const resultCard = (): { title: string; message: string } | null => {
    const r = game.result;
    if (!r) return null;
    let title: string;
    if (r.winner === null) title = t('resultDraw');
    else if (ai) title = r.winner === 'white' ? t('resultWin') : t('resultLoss');
    else title = t(r.winner === 'white' ? 'resultWhite' : 'resultBlack');
    if (r.reason === 'resigned' && ai) title = k('finishedEarly');
    let reason: string;
    switch (r.reason) {
      case 'noMoves':
        reason = ai
          ? t(r.winner === 'white' ? 'reasonNoMovesWin' : 'reasonNoMovesLoss')
          : t(r.winner === 'white' ? 'reasonNoMovesWhite' : 'reasonNoMovesBlack');
        break;
      case 'repetition':
        reason = t('reasonRepetition');
        break;
      case 'kingMoves':
        reason = t('reasonKingMoves');
        break;
      case 'agreed':
        reason = t('reasonAgreed');
        break;
      default:
        reason = t('reasonResigned');
    }
    const tail = ai ? t(newBest ? 'resultRankedBest' : 'resultRanked', { score: num(score), best: num(best) }) : t('resultUnranked');
    return { title, message: `${reason} ${tail}` };
  };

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
      message: t(ai ? 'idleBody' : 'idleBodyPvp', modeVars),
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
          message: t('welcomeBody', { ...modeVars, moves: num(moveCount) }),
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
    ['Esc P', t('keyCancel')],
    ['U', t('keyUndo')],
    ['D', t('keyDraw')],
    ['R', t('keyNew')],
  ];
  const note = ai ? t('noteAi', { max: num(MAX_SCORE) }) : t('notePvp');

  return (
    <div ref={rootRef} className={`arc-game ${styles.game}`} style={{ '--game-color': 'var(--game-dama)' } as CSSProperties}>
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
          { label: k('best'), value: num(best), highlight: newBest },
          { label: t('statPieces'), value: `${num(white)}–${num(black)}` },
          { label: t('statMoves'), value: num(moveCount) },
          { label: k('time'), value: formatClock(seconds) },
        ]}
      />

      <div className={styles.layout}>
        <div className={styles.boardCol}>
          <div className={`arc-game__board arc-board-tap ${styles.boardWrap}`} data-testid="dama-frame">
            <Board
              board={game.board}
              movable={movable}
              must={interactive ? must : NONE}
              targets={targets}
              steps={steps}
              selected={sel?.from ?? null}
              last={play.last}
              focusSq={focusSq}
              focusTick={focusTick}
              interactive={interactive}
              label={t('boardLabel', { n: game.board.size })}
              describe={describe}
              onPick={pickSquare}
              onDrag={dragSquare}
            />
            {overlay && <GameOverlay {...overlay} />}
          </div>
          <p className={styles.notice} role="status" aria-live="polite">
            {notice ? t(NOTICE_KEY[notice]) : ''}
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
              {ai && (
                <button type="button" className="arc-btn" onClick={offerDraw} disabled={!interactive}>
                  {t('offerDraw')}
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
            <Setup variant={variant} opponent={opponent} onChange={changeSetup} disabled={pending !== null} />
            <p className={styles.note}>
              {t(variant === 'hu8' ? (dental ? 'noteHu8Dental' : 'noteHu8') : dental ? 'noteIntl10Dental' : 'noteIntl10')}
            </p>
            <p className={styles.note}>{note}</p>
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
                [t('touchDrag'), t('touchDragAction')],
                [t('touchBadge'), t('touchBadgeAction')],
              ]}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}

export default DamaGame;
