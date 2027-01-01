import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  clearSession,
  FinishButton,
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
  useDental,
  useImmersive,
  useKitMessages,
  useLang,
  useMessages,
  useRestoredSession,
  useRunTimer,
  useSessionAutosave,
  type ArcadeGameProps,
  type ArcadeStatus,
  type OverlayAction,
  type SessionEnvelope,
} from './arcade';
import { DentalToggle } from './components/DentalToggle';
import { Field, type FieldHandle } from './components/Field';
import { useMissileKeyboard, type MissileKeyApi } from './hooks/useMissileKeyboard';
import { useAnimationFrame } from './hooks/useAnimationFrame';
import { MESSAGES } from './i18n';
import { AMMO_BONUS, CITY_BONUS, FIELD_H, FIELD_W, MAX_STEPS, MIN_AIM_Y, TICK_MS, WAVE_AMMO } from './logic/constants';
import { advance, fire } from './logic/game';
import { fromSaved, toSaved, type SavedGame } from './logic/persist';
import { multiplier, scoringFor, waveBonus } from './logic/scoring';
import type { GameState, SiteIndex } from './logic/types';
import { finishWave, newRun, startWave } from './logic/waves';
import { useRulesSections } from './rules';
import { isSavedMissile, SESSION_SCHEMA } from './session';
import styles from './MissileDefenseGame.module.css';

const GAME = 'missiledefense' as const;
/** How long the "Wave N cleared" card stays before the next wave. */
export const WAVE_CARD_MS = 1600;
/** How long a refused shot's status line ("No ammo", "Too low") stays. */
export const STATUS_MS = 1200;
/** The React snapshot (stats, autosave) is refreshed at least this often while a wave runs. */
const SYNC_MS = 100;
const SCORING = scoringFor();
/** Where the keyboard cross-hair starts. */
const AIM_HOME = { x: FIELD_W / 2, y: FIELD_H / 2 };

type Ui = 'idle' | 'running' | 'paused' | 'over';
type Bonus = { wave: number; cities: number; ammo: number; mult: number; total: number };

function bonusOf(s: GameState): Bonus {
  return {
    wave: s.wave,
    cities: s.cities.filter(Boolean).length,
    ammo: s.ammo.reduce((n, a, i) => n + (s.sitesAlive[i] ? a : 0), 0),
    mult: multiplier(s.wave),
    total: waveBonus(s),
  };
}

function freshSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0;
}

/** A restored run comes back paused; a wave that cleared just before the save is closed (banked once). */
function bootRun(restored: SessionEnvelope<SavedGame> | null): { state: GameState; ui: Ui; bonus: Bonus | null } {
  const s = restored ? fromSaved(restored.data) : null;
  if (!s) return { state: newRun(freshSeed()), ui: 'idle', bonus: null };
  if (s.phase === 'wave-clear') return { state: finishWave(s), ui: 'paused', bonus: s.bonusBanked ? null : bonusOf(s) };
  return { state: s, ui: 'paused', bonus: null };
}

/** Fields the React snapshot must pick up at once. */
function hudChanged(a: GameState, b: GameState): boolean {
  return (
    a.phase !== b.phase ||
    a.score !== b.score ||
    a.wave !== b.wave ||
    a.ammo.some((n, i) => n !== b.ammo[i]) ||
    a.cities.some((c, i) => c !== b.cities[i])
  );
}

export function MissileDefenseGame(props: ArcadeGameProps = {}) {
  const { embedded = false } = props;
  const t = useMessages(MESSAGES);
  const k = useKitMessages();
  const [lang] = useLang();
  const num = useCallback((n: number) => formatNumber(n, lang), [lang]);
  const name = gameName(GAME, lang);
  const rulesSections = useRulesSections();
  const [dental] = useDental();

  const restored = useRestoredSession<SavedGame>(GAME, SESSION_SCHEMA, isSavedMissile);
  const [boot] = useState(() => bootRun(restored));
  /** React's copy of the run: drives the stats, the cards and the autosave. */
  const [view, setView] = useState<GameState>(boot.state);
  /** The live simulation, advanced every animation frame without re-rendering. */
  const liveRef = useRef<GameState>(boot.state);
  const lastSyncRef = useRef(0);
  /** Frame time not yet turned into fixed ticks. */
  const accRef = useRef(0);
  const fieldRef = useRef<FieldHandle>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const immersive = useImmersive(rootRef);

  const [ui, setUi] = useState<Ui>(boot.ui);
  const [welcomeBack, setWelcomeBack] = useState(boot.ui === 'paused');
  const [pending, setPending] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishedEarly, setFinishedEarly] = useState(false);
  const [runId, setRunId] = useState(0);
  const [bonus, setBonus] = useState<Bonus | null>(boot.bonus);
  const [notice, setNotice] = useState<{ text: string; id: number } | null>(null);
  /** The keyboard cross-hair; drawn only once the keyboard has been used. */
  const aimRef = useRef({ ...AIM_HOME, shown: false });

  const uiRef = useRef(ui);
  uiRef.current = ui;

  /** A wave is being played: the loop runs, the clock ticks. */
  const active = ui === 'running' && !pending && !finishOpen;
  const status: ArcadeStatus = ui === 'idle' ? 'idle' : ui === 'over' ? 'gameOver' : ui === 'paused' || pending ? 'paused' : 'running';
  const inProgress = ui === 'running' || ui === 'paused';
  const seconds = useRunTimer(active, runId, runId === 0 && restored ? restored.seconds : 0);

  // Endless waves: a run ends when the last city falls, or with Finish.
  const stats = useArcadeRun({
    gameId: GAME,
    status,
    score: view.score,
    seconds,
    runKey: runId,
    outcome: () => (finishedEarly ? 'finished' : 'over'),
    props,
  });

  const saveData = useMemo(() => toSaved(view), [view]);
  const savedAt = useSessionAutosave({
    gameId: GAME,
    schema: SESSION_SCHEMA,
    enabled: inProgress,
    discard: ui === 'over',
    data: saveData,
    seconds,
    score: view.score,
  });

  /**
   * Replace the run (start, fire, wave change…): live state and snapshot together. `nextBonus` (when given) is set in
   * the same React batch, so the wave card never shows for a frame without its numbers.
   */
  const commit = useCallback((next: GameState, nextBonus?: Bonus | null) => {
    liveRef.current = next;
    lastSyncRef.current = Date.now();
    if (nextBonus !== undefined) setBonus(nextBonus);
    setView(next);
    fieldRef.current?.draw(next);
  }, []);

  const onFrame = useCallback(
    (dt: number) => {
      const prev = liveRef.current;
      if (prev.phase !== 'playing') return;
      // Whole fixed ticks only; the remainder waits for the next frame, a long stall is dropped (catch-up cap).
      accRef.current += dt;
      const n = Math.min(MAX_STEPS, Math.floor(accRef.current / TICK_MS + 1e-6));
      if (n === 0) return;
      accRef.current = n === MAX_STEPS ? 0 : Math.max(0, accRef.current - n * TICK_MS);
      const next = advance(prev, n * TICK_MS, SCORING);
      if (next === prev) return;
      if (next.phase === 'wave-clear') {
        // Bank the bonus once, the moment the wave clears; the card shows what it paid.
        commit(finishWave(next), bonusOf(next));
        return;
      }
      if (next.phase === 'over') {
        commit(next);
        setUi('over');
        return;
      }
      liveRef.current = next;
      fieldRef.current?.draw(next);
      const now = Date.now();
      if (hudChanged(prev, next) || now - lastSyncRef.current >= SYNC_MS) {
        lastSyncRef.current = now;
        setView(next);
      }
    },
    [commit],
  );

  const looping = active && view.phase === 'playing';
  useAnimationFrame(looping, onFrame);
  useEffect(() => {
    if (!looping) accRef.current = 0;
  }, [looping]);

  // The "Wave N cleared" card, then the next wave. It waits while the run is paused.
  useEffect(() => {
    if (!active || view.phase !== 'wave-clear') return;
    const id = window.setTimeout(() => {
      const s = liveRef.current;
      if (s.phase !== 'wave-clear') return;
      commit(startWave(finishWave(s), s.wave + 1), null);
    }, WAVE_CARD_MS);
    return () => window.clearTimeout(id);
  }, [active, view.phase, view.wave, commit]);

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), STATUS_MS);
    return () => window.clearTimeout(id);
  }, [notice]);

  // ── Run lifecycle ──────────────────────────────────────────
  const startNewRun = useCallback(() => {
    setWelcomeBack(false);
    setPending(false);
    setFinishedEarly(false);
    setNotice(null);
    aimRef.current = { ...AIM_HOME, shown: aimRef.current.shown };
    setRunId((n) => n + 1);
    commit(newRun(freshSeed()), null);
    setUi('running');
  }, [commit]);

  const pause = useCallback(() => {
    if (uiRef.current === 'running') {
      uiRef.current = 'paused';
      setUi('paused');
    }
  }, []);

  const togglePause = useCallback(() => {
    if (pending) return;
    setWelcomeBack(false);
    if (uiRef.current === 'running') pause();
    else if (uiRef.current === 'paused') {
      uiRef.current = 'running';
      setUi('running');
    }
  }, [pending, pause]);

  const primary = useCallback(() => {
    const u = uiRef.current;
    if (u === 'idle' || u === 'over') startNewRun();
    else if (u === 'paused') togglePause();
  }, [startNewRun, togglePause]);

  const requestNew = useCallback(() => {
    const u = uiRef.current;
    if (u === 'idle' || u === 'over') startNewRun();
    else {
      pause();
      setWelcomeBack(false);
      setPending(true);
    }
  }, [startNewRun, pause]);

  const finishEarly = useCallback(() => {
    if (uiRef.current !== 'running' && uiRef.current !== 'paused') return;
    setWelcomeBack(false);
    setPending(false);
    setFinishedEarly(true);
    setNotice(null);
    setUi('over');
  }, []);

  const discardSave = useCallback(() => {
    clearSession(GAME);
    setWelcomeBack(false);
    setPending(false);
    setRunId((n) => n + 1);
    commit(newRun(freshSeed()), null);
    setUi('idle');
  }, [commit]);

  // Leaving the tab or the window pauses the run; coming back needs a tap or a key.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', pause);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', pause);
    };
  }, [pause]);

  // Opening the rules pauses a running wave; closing them leaves it paused.
  const onRulesOpen = useCallback((open: boolean) => open && pause(), [pause]);

  // ── Firing ─────────────────────────────────────────────────
  const blockedRef = useRef(false);
  blockedRef.current = pending || finishOpen;
  const canFire = () => uiRef.current === 'running' && !blockedRef.current && liveRef.current.phase === 'playing';

  const tryFire = useCallback(
    (x: number, y: number, site?: SiteIndex) => {
      if (!canFire()) return;
      const r = fire(liveRef.current, x, y, site);
      if (r.fired) commit(r.state);
      else {
        // Out of ammo wins over a low tap: refilling is not something the player can fix by aiming higher.
        const outOfAmmo = liveRef.current.ammo.every((a) => a <= 0);
        setNotice((n) => ({ text: t(!outOfAmmo && y > MIN_AIM_Y ? 'tooLow' : 'noAmmo'), id: (n?.id ?? 0) + 1 }));
      }
    },
    [commit, t],
  );

  const aim = useCallback((dx: number, dy: number) => {
    const a = aimRef.current;
    aimRef.current = {
      x: Math.min(FIELD_W, Math.max(0, a.x + dx)),
      y: Math.min(MIN_AIM_Y, Math.max(0, a.y + dy)),
      shown: true,
    };
    fieldRef.current?.draw(liveRef.current);
  }, []);

  const fireAtCrosshair = useCallback(
    (site?: SiteIndex) => {
      const a = aimRef.current;
      if (!a.shown) {
        aimRef.current = { ...a, shown: true };
        fieldRef.current?.draw(liveRef.current);
      }
      tryFire(a.x, a.y, site);
    },
    [tryFire],
  );

  const crosshair = useCallback(() => (aimRef.current.shown ? { x: aimRef.current.x, y: aimRef.current.y } : null), []);
  const readLive = useCallback(() => liveRef.current, []);

  // ── Keys ───────────────────────────────────────────────────
  const overlayUp = useRef(false);
  const apiValue: MissileKeyApi = {
    pending,
    playing: active && view.phase === 'playing',
    fullscreen: immersive.active,
    confirmPending: startNewRun,
    cancelPending: () => setPending(false),
    aim,
    fire: fireAtCrosshair,
    primary,
    togglePause,
    requestNew,
  };
  const apiRef = useRef(apiValue);
  apiRef.current = apiValue;
  useMissileKeyboard(apiRef, overlayUp);

  // ── View ───────────────────────────────────────────────────
  const best = Math.max(stats.best, view.score);
  const newBest = ui === 'over' && view.score > 0 && view.score > stats.bestBeforeRun;
  const citiesLeft = view.cities.filter(Boolean).length;
  const ammoLeft = view.ammo.reduce((n, a) => n + a, 0);

  let overlay: { title: string; message: string; actions: OverlayAction[] } | null = null;
  if (pending) {
    overlay = {
      title: t('confirmTitle'),
      message: t('confirmBody'),
      actions: [
        { label: t('confirmYes'), onClick: startNewRun, primary: true, kbd: 'Enter' },
        { label: t('confirmNo'), onClick: () => setPending(false), kbd: 'Esc' },
      ],
    };
  } else if (ui === 'idle') {
    overlay = {
      title: name,
      message: t('idleBody', { ammo: num(WAVE_AMMO) }),
      actions: [{ label: k('start'), onClick: startNewRun, primary: true, kbd: t('kbdSpace') }],
    };
  } else if (ui === 'paused') {
    overlay = welcomeBack
      ? {
          title: k('welcomeBack'),
          message: t('welcomeBody', { wave: num(view.wave), score: num(view.score) }),
          actions: [
            { label: k('resume'), onClick: togglePause, primary: true, kbd: 'P' },
            { label: k('newGame'), onClick: startNewRun },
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
  } else if (ui === 'over') {
    const vars = { wave: num(view.wave), score: num(view.score), best: num(best) };
    overlay = {
      title: finishedEarly ? k('finishedEarly') : t('overTitle'),
      message: finishedEarly ? t('finishedBody', vars) : t(newBest ? 'overBodyNewBest' : 'overBody', vars),
      actions: [{ label: t('playAgain'), onClick: startNewRun, primary: true, kbd: t('kbdSpace') }],
    };
  }
  // The key handler lets the card take Space / Enter from a click-focused control.
  overlayUp.current = overlay !== null;

  const showBonus = overlay === null && view.phase === 'wave-clear';
  const card = showBonus ? (bonus ?? bonusOf(view)) : null;
  // The polite line under the field: a refused shot, or the cleared wave. The result is announced by its card.
  const liveText = ui === 'over' ? '' : (notice?.text ?? (card ? `${t('waveCleared', { n: num(card.wave) })}. ${t('bonusTotal', { n: num(card.total) })}` : ''));

  const primaryLabel = ui === 'running' ? k('pause') : ui === 'paused' ? k('resume') : ui === 'over' ? t('playAgain') : k('start');
  const keyRows: [string, string][] = [
    ['← ↑ → ↓', t('keyAim')],
    ['A S D 1 2 3', t('keyFireSite')],
    [t('kbdSpace'), t('keyFireNearest')],
    ['P Esc', t('keyPause')],
    ['R', t('keyNew')],
  ];

  return (
    <div ref={rootRef} className={`arc-game ${styles.game}`} style={{ '--game-color': 'var(--game-missiledefense)' } as CSSProperties}>
      {!embedded && (
        <header className="arc-game__head">
          <div>
            <h1 className="arc-game__title">{name}</h1>
            <p className="arc-game__sub">{t('subtitle')}</p>
          </div>
        </header>
      )}

      <StatPanel
        status={status}
        items={[
          { label: k('score'), value: num(view.score) },
          { label: k('best'), value: num(best), highlight: newBest },
          { label: t('statWave'), value: num(view.wave) },
          { label: t('statCities'), value: num(citiesLeft) },
          { label: t('statAmmo'), value: num(ammoLeft) },
        ]}
      />

      <div className={styles.layout}>
        <div className={styles.fieldCol}>
          <div className={`arc-game__board arc-board-touch ${styles.fieldWrap}`} data-testid="md-frame" data-dental={dental ? 'on' : 'off'}>
            <Field
              ref={fieldRef}
              state={view}
              source={readLive}
              crosshair={crosshair}
              dental={dental}
              label={t(dental ? 'fieldLabelDental' : 'fieldLabel', { cities: num(citiesLeft), left: num(view.ammo[0]), middle: num(view.ammo[1]), right: num(view.ammo[2]) })}
              onFire={tryFire}
            />
            {card && (
              <div className={styles.waveCard} aria-hidden="true" data-testid="md-wave-card">
                <strong>{t('waveCleared', { n: num(card.wave) })}</strong>
                <span>{t('bonusCities', { n: num(card.cities), each: num(CITY_BONUS) })}</span>
                <span>{t('bonusAmmo', { n: num(card.ammo), each: num(AMMO_BONUS) })}</span>
                <span>{t('bonusMultiplier', { n: num(card.mult) })}</span>
                <strong>{t('bonusTotal', { n: num(card.total) })}</strong>
              </div>
            )}
            {overlay && <GameOverlay {...overlay} />}
          </div>
          <p className={styles.notice}>
            <span role="status" aria-live="polite" data-testid="md-live">
              {liveText}
            </span>
          </p>
        </div>

        <aside className={styles.side}>
          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelGame')}</h2>
            <div className={styles.buttons}>
              <button
                type="button"
                className="arc-btn arc-btn--primary"
                data-testid="md-primary"
                onClick={ui === 'running' || ui === 'paused' ? togglePause : startNewRun}
                disabled={pending}
              >
                {primaryLabel}
              </button>
              <button type="button" className="arc-btn" onClick={requestNew} disabled={ui === 'idle' || pending}>
                {k('newGame')}
              </button>
            </div>
            <div className={styles.tools}>
              <RulesButton sections={rulesSections} gameId={GAME} onOpenChange={onRulesOpen} hotkey={false} />
              <FinishButton score={view.score} visible={inProgress} onFinish={finishEarly} onOpenChange={setFinishOpen} />
              <FullscreenButton immersive={immersive} />
            </div>
            <div className={styles.save}>
              <SaveBadge savedAt={inProgress ? savedAt : null} onDiscard={discardSave} />
            </div>
          </section>

          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelSettings')}</h2>
            <DentalToggle />
            {dental && <p className={styles.note}>{t('noteDental')}</p>}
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

export default MissileDefenseGame;
