import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import {
  FinishButton,
  formatClock,
  formatNumber,
  FullscreenButton,
  gameName,
  GameOverlay,
  KeyHelp,
  RulesButton,
  SaveBadge,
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
  type ArcadeGameProps,
  type OverlayAction,
} from './arcade';
import { MESSAGES, MODE_KEY, type GomokuMessageKey } from './i18n';
import { AISpeedToggle } from './components/AISpeedToggle';
import { GameBoard } from './components/GameBoard';
import { DentalToggle } from './components/DentalToggle';
import { ModeSelect } from './components/ModeSelect';
import { SoundToggle } from './components/SoundToggle';
import { useAIDelay } from './hooks/useAIDelay';
import { useAITurn } from './hooks/useAITurn';
import { readBestStreaks, useBestStreaks } from './hooks/useBestStreak';
import { useGomokuKeys } from './hooks/useGomokuKeys';
import { useIconStyle } from './hooks/useIconStyle';
import { useSound } from './hooks/useSound';
import { useRulesSections } from './rules';
import { advanceGame, arcadeStatusOf, createInitialState, isHumanTurn } from './logic/game';
import { moveFocus } from './logic/grid';
import { isGomokuState, restoreSavedState, wasRoundInProgress } from './logic/persist';
import { isRanked, stateOutcome, winScoreRange } from './logic/scoring';
import type { GameAction, GameState, Mode } from './logic/types';
import styles from './GomokuGame.module.css';

/** Bump when GameState changes shape; older saves are then discarded. */
const SESSION_SCHEMA = 1;

const MODE_ORDER: readonly Mode[] = ['pvp', 'easy', 'medium', 'hard'];

type T = (key: GomokuMessageKey, vars?: Record<string, string | number>) => string;

const keyRows = (t: T): [string, string][] => [
  ['← ↑ → ↓', t('keyMove')],
  [`${t('kbdSpace')} Enter`, t('keyPlace')],
  ['P Esc', t('keyPause')],
  ['R', t('keyNewRound')],
  ['N 1–4', t('keyMode')],
  ['I', t('keyIcons')],
  ['C', t('keyReset')],
];

const rng = () => Math.random();
const reducer = (state: GameState, action: GameAction): GameState => advanceGame(state, action, { rng });

/* Dental mode draws black pieces as molars and white ones as incisors, so PvP texts name the shape. */
const tally = (state: GameState, t: T, num: (n: number) => string, dental: boolean): { label: string; value: string } => {
  const { black, white, draws } = state.scores;
  if (state.mode === 'pvp') return { label: t(dental ? 'tallyPvpTooth' : 'tallyPvp'), value: `${num(black)}–${num(white)}–${num(draws)}` };
  const human = state.humanStone === 'B' ? black : white;
  const ai = state.humanStone === 'B' ? white : black;
  return { label: t('tallyDuel'), value: `${num(human)}–${num(ai)}–${num(draws)}` };
};

const turnLabel = (state: GameState, t: T, dental: boolean): string => {
  if (state.mode === 'pvp') {
    if (dental) return t(state.current === 'B' ? 'turnMolar' : 'turnIncisor');
    return t(state.current === 'B' ? 'turnBlack' : 'turnWhite');
  }
  return t(isHumanTurn(state) ? 'yourTurn' : 'aiThinking');
};

const resultTitle = (state: GameState, t: T, dental: boolean): string => {
  if (state.status === 'draw' || state.winner === null) return t('draw');
  if (state.mode === 'pvp') {
    if (dental) return t(state.winner === 'B' ? 'molarWins' : 'incisorWins');
    return t(state.winner === 'B' ? 'blackWins' : 'whiteWins');
  }
  return t(state.winner === state.humanStone ? 'youWin' : 'aiWins');
};

/**
 * The streak and the best streak. Phones show the short "0 ★3" (the full "0 · best 3" was cut off in its column);
 * screen readers always get the full wording.
 */
function StreakValue({ n, best, full }: { n: string; best: string; full: string }) {
  return (
    <span title={full} data-testid="gomoku-streak">
      <span className={styles.streakFull}>{full}</span>
      <span className={styles.streakShort} aria-hidden="true">
        {n} <span className={styles.streakBest}>★{best}</span>
      </span>
    </span>
  );
}

export function GomokuGame(props: ArcadeGameProps = {}) {
  const { embedded = false } = props;
  const t = useMessages(MESSAGES);
  const k = useKitMessages();
  const [lang] = useLang();
  const name = gameName('gomoku', lang);
  const num = (n: number) => formatNumber(n, lang);
  const restored = useRestoredSession<GameState>('gomoku', SESSION_SCHEMA, isGomokuState);
  const [boot] = useState(() => {
    const deviceBest = readBestStreaks();
    // Ranked by default: the arcade scores rounds against the AI; PvP is one key away.
    if (!restored) return { state: createInitialState({ bestStreaks: deviceBest, mode: 'medium' }), seconds: 0 };
    return {
      state: restoreSavedState(restored.data, deviceBest),
      seconds: wasRoundInProgress(restored.data) ? restored.seconds : 0,
    };
  });

  const [state, dispatch] = useReducer(reducer, boot.state);
  const [welcomeBack, setWelcomeBack] = useState(restored !== null);
  const [confirmReset, setConfirmReset] = useState(false);
  // The Finish confirm is open: the clock and the AI stand still without leaving `playing`.
  const [finishOpen, setFinishOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const immersive = useImmersive(rootRef);
  const rulesSections = useRulesSections();

  const { style: iconStyle, toggle: toggleIconStyle } = useIconStyle();
  const { speed: aiSpeed, delayMs: aiDelay, setSpeed: setAISpeed } = useAIDelay();
  const sound = useSound();
  useBestStreaks(state.bestStreaks);

  const status = arcadeStatusOf(state.status);
  const seconds = useRunTimer(
    status === 'running' && !confirmReset && !finishOpen,
    state.round,
    state.round === boot.state.round ? boot.seconds : 0,
  );

  const stats = useArcadeRun({
    gameId: 'gomoku',
    status,
    score: state.roundScore,
    seconds,
    runKey: state.round,
    outcome: () => stateOutcome(state),
    ranked: isRanked(state.mode),
    props,
  });


  // The match (scores, streak, points) survives between rounds; only an
  // explicit reset / discard (which returns to idle) drops the save.
  const savedAt = useSessionAutosave({
    gameId: 'gomoku',
    schema: SESSION_SCHEMA,
    enabled: state.status !== 'idle' && state.status !== 'finished',
    discard: state.status === 'idle' || state.status === 'finished',
    data: state,
    seconds,
    score: state.points,
  });

  useAITurn(state, dispatch, aiDelay, !confirmReset && !finishOpen);

  // Sound: one click per placed stone, a cue when a round ends.
  const lastMoveCountRef = useRef(state.moveCount);
  useEffect(() => {
    if (state.moveCount > lastMoveCountRef.current) sound.click();
    lastMoveCountRef.current = state.moveCount;
  }, [state.moveCount, sound]);
  const lastStatusRef = useRef(state.status);
  useEffect(() => {
    if (lastStatusRef.current === 'playing') {
      if (state.status === 'won') sound.win();
      else if (state.status === 'draw') sound.draw();
    }
    lastStatusRef.current = state.status;
  }, [state.status, sound]);

  const start = useCallback(() => {
    setWelcomeBack(false);
    dispatch({ type: 'start' });
  }, []);

  const togglePause = useCallback(() => {
    if (state.status === 'playing') dispatch({ type: 'pause' });
    else if (state.status === 'paused') {
      setWelcomeBack(false);
      dispatch({ type: 'resume' });
    }
  }, [state.status]);

  const newRound = useCallback(() => {
    setWelcomeBack(false);
    dispatch({ type: state.status === 'idle' ? 'start' : 'newRound' });
  }, [state.status]);

  const openRules = useCallback((open: boolean) => {
    if (open) dispatch({ type: 'pause' });
  }, []);

  const finishEarly = useCallback(() => {
    setWelcomeBack(false);
    dispatch({ type: 'finish' });
  }, []);

  const place = useCallback((index: number) => dispatch({ type: 'place', index }), []);
  const focusCell = useCallback((index: number) => dispatch({ type: 'focus', index }), []);

  const selectMode = useCallback(
    (mode: Mode) => {
      if (mode === state.mode) return;
      setWelcomeBack(false);
      setConfirmReset(false);
      dispatch({ type: 'changeMode', mode });
    },
    [state.mode],
  );

  const hasMatch = state.status !== 'idle' || state.points > 0 || state.currentStreak > 0;
  const requestReset = useCallback(() => {
    if (hasMatch) setConfirmReset(true);
  }, [hasMatch]);
  const confirmResetMatch = useCallback(() => {
    setConfirmReset(false);
    setWelcomeBack(false);
    dispatch({ type: 'resetMatch' });
  }, []);
  const cancelReset = useCallback(() => setConfirmReset(false), []);

  const discardSave = useCallback(() => {
    setConfirmReset(false);
    setWelcomeBack(false);
    dispatch({ type: 'resetMatch' });
  }, []);

  const primary = useCallback(() => {
    switch (state.status) {
      case 'idle':
        start();
        return;
      case 'paused':
        togglePause();
        return;
      case 'won':
      case 'draw':
      case 'finished':
        newRound();
        return;
      case 'playing':
        place(state.focusIndex);
    }
  }, [state.status, state.focusIndex, start, togglePause, newRound, place]);

  useGomokuKeys({
    onMove: (direction) => {
      if (state.status === 'playing') focusCell(moveFocus(state.focusIndex, direction));
    },
    onPrimary: primary,
    onTogglePause: togglePause,
    onNewRound: newRound,
    onCycleMode: () => selectMode(MODE_ORDER[(MODE_ORDER.indexOf(state.mode) + 1) % MODE_ORDER.length] as Mode),
    onSelectMode: selectMode,
    onToggleIcons: toggleIconStyle,
    onResetMatch: requestReset,
    confirm: confirmReset ? { onConfirm: confirmResetMatch, onCancel: cancelReset } : null,
  });

  const best = Math.max(stats.best, state.roundScore);
  const newBest = status === 'gameOver' && state.roundScore > 0 && state.roundScore > stats.bestBeforeRun;
  const ranked = isRanked(state.mode);
  const record = tally(state, t, num, iconStyle === 'tooth');
  const modeLabel = t(MODE_KEY[state.mode]);
  const interactive = state.status === 'playing' && isHumanTurn(state) && !confirmReset && !finishOpen;

  let overlay: { title: string; message: string; actions: OverlayAction[] } | null = null;
  if (confirmReset) {
    overlay = {
      title: t('resetTitle'),
      message: t('resetBody'),
      actions: [
        { label: t('resetMatch'), onClick: confirmResetMatch, primary: true, kbd: 'Enter' },
        { label: t('keepPlaying'), onClick: cancelReset, kbd: 'Esc' },
      ],
    };
  } else if (state.status === 'idle') {
    overlay = {
      title: name,
      message: t(ranked ? 'idleBodyRanked' : 'idleBodyUnranked', { mode: modeLabel }),
      actions: [{ label: k('start'), onClick: start, primary: true, kbd: t('kbdSpace') }],
    };
  } else if (state.status === 'paused') {
    overlay = welcomeBack
      ? {
          title: k('welcomeBack'),
          message: t('welcomeBody', { mode: modeLabel, tally: record.label, record: record.value, points: num(state.points) }),
          actions: [
            { label: t('continue'), onClick: togglePause, primary: true, kbd: 'P' },
            { label: t('newRound'), onClick: newRound, kbd: 'R' },
          ],
        }
      : {
          title: k('paused'),
          message: t('pausedBody'),
          actions: [
            { label: k('resume'), onClick: togglePause, primary: true, kbd: 'P' },
            { label: t('newRound'), onClick: newRound, kbd: 'R' },
          ],
        };
  } else if (status === 'gameOver') {
    overlay = {
      title: state.status === 'finished' ? k('finishedEarly') : resultTitle(state, t, iconStyle === 'tooth'),
      message: ranked
        ? t(newBest ? 'roundNewBest' : 'roundRanked', { round: num(state.roundScore), points: num(state.points), best: num(best) })
        : t('roundPvp', { tally: record.label, record: record.value }),
      actions: [{ label: t('newRound'), onClick: newRound, primary: true, kbd: 'R' }],
    };
  }

  const primaryLabel =
    state.status === 'idle'
      ? k('start')
      : state.status === 'playing'
        ? k('pause')
        : state.status === 'paused'
          ? k('resume')
          : t('nextRound');
  const primaryClick = state.status === 'playing' ? togglePause : primary;

  return (
    <div
      ref={rootRef}
      className={`arc-game gmk-app ${styles.game}`}
      data-mode={state.mode}
      data-icon-style={iconStyle}
      style={{ '--game-color': 'var(--game-gomoku)' } as CSSProperties}
    >
      {!embedded && (
        <header className="arc-game__head">
          <div>
            <h1 className="arc-game__title">
              <span className={styles.titleIcon} aria-hidden="true">
                {iconStyle === 'tooth' ? '🦷' : '⚫⚪'}
              </span>{' '}
              {name}
            </h1>
            <p className="arc-game__sub">
              {t(iconStyle === 'tooth' ? 'subTooth' : 'subStone')}
            </p>
          </div>
        </header>
      )}

      <StatPanel
        status={status}
        statusLabel={status === 'running' ? turnLabel(state, t, iconStyle === 'tooth') : undefined}
        items={[
          { label: t('points'), value: num(state.points) },
          { label: k('best'), value: num(best), highlight: newBest },
          { label: record.label, value: record.value },
          { label: t('streak'), value: <StreakValue n={num(state.currentStreak)} best={num(state.bestStreaks[state.mode])} full={t('streakValue', { n: num(state.currentStreak), best: num(state.bestStreaks[state.mode]) })} /> },
          { label: k('time'), value: formatClock(seconds) },
        ]}
      />

      <div className={styles.layout}>
        <div className={`arc-game__board arc-board-tap ${styles.boardWrap}`}>
          <GameBoard
            board={state.board}
            winningLine={state.winningLine}
            lastMoveIndex={state.lastMoveIndex}
            focusIndex={state.focusIndex}
            interactive={interactive}
            iconStyle={iconStyle}
            onPlace={place}
            onFocusCell={focusCell}
          />
          {overlay && <GameOverlay {...overlay} />}
        </div>

        <aside className={styles.side}>
          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelGame')}</h2>
            <div className={styles.buttons}>
              <button type="button" className="arc-btn arc-btn--primary" onClick={primaryClick}>
                {primaryLabel}
              </button>
              <button type="button" className="arc-btn" onClick={newRound} disabled={state.status === 'idle'}>
                {t('newRound')}
              </button>
            </div>
            <div className={styles.tools}>
              <RulesButton sections={rulesSections} gameId="gomoku" onOpenChange={openRules} hotkey={false} />
              <FinishButton
                score={state.roundScore}
                visible={state.status === 'playing' || state.status === 'paused'}
                onFinish={finishEarly}
                onOpenChange={setFinishOpen}
              />
              <FullscreenButton immersive={immersive} />
            </div>
            <button
              type="button"
              className={`arc-btn arc-btn--ghost ${styles.reset}`}
              onClick={requestReset}
              disabled={!hasMatch}
            >
              {t('resetMatch')} <kbd className="arc-kbd">C</kbd>
            </button>
            <div className={styles.save}>
              <SaveBadge savedAt={state.status !== 'idle' ? savedAt : null} onDiscard={discardSave} />
            </div>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelMode')}</h2>
            <ModeSelect mode={state.mode} onChange={selectMode} />
            <p className={styles.note}>
              {ranked
                ? t('noteRanked', {
                    min: num(winScoreRange(state.mode as Exclude<Mode, 'pvp'>).min),
                    max: num(winScoreRange(state.mode as Exclude<Mode, 'pvp'>).max),
                  })
                : t('notePvp')}
            </p>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelSettings')}</h2>
            <div className={styles.settings}>
              <AISpeedToggle speed={aiSpeed} onChange={setAISpeed} disabled={state.mode === 'pvp'} />
              <DentalToggle enabled={iconStyle === 'tooth'} onToggle={toggleIconStyle} />
              <SoundToggle enabled={sound.enabled} onToggle={sound.toggle} />
            </div>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelKeys')}</h2>
            <KeyHelp rows={keyRows(t)} />
            <TouchHelp
              rows={[
                [t('touchTap'), t('touchTapAction')],
                [t('touchRing'), t('touchRingAction')],
              ]}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}

export default GomokuGame;
