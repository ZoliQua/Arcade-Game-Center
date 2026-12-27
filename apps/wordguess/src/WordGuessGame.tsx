import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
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
import { GuessGrid } from './components/GuessGrid';
import { Keyboard } from './components/Keyboard';
import { bestMarks } from './components/layouts';
import { Setup } from './components/Setup';
import { ToothFrame } from './components/ToothFrame';
import { MESSAGES, type WordGuessMessageKey } from './i18n';
import { upper, type WordLang } from './logic/letters';
import {
  backspace,
  finish,
  hardViolation,
  MAX_TRIES,
  newPlay,
  nextRound,
  roundStatus,
  roundTouched,
  submit,
  switchLang,
  type as typeKey,
  type PlayState,
} from './logic/play';
import { MAX_SCORE, wordScore } from './logic/scoring';
import { isWordGuessSession, playFitsLists, SESSION_SCHEMA, toSession, type WordGuessSession } from './logic/session';
import { loadWords, type WordLists } from './logic/words';
import { useRulesSections } from './rules';
import styles from './WordGuessGame.module.css';

const GAME = 'wordguess' as const;
/** The languages' names in the UI language ("angol", "Englisch"), not their own names. */
const LANG_KEY: Record<WordLang, WordGuessMessageKey> = { en: 'langEn', hu: 'langHu', de: 'langDe' };
const PREF_KEY = 'wordguess.setup';
/** Lets the last guess show before the result card covers the board. */
export const RESULT_DELAY_MS = 800;
/** How long a refusal message stays up. */
export const MESSAGE_MS = 2200;

type Phase = 'idle' | 'live' | 'paused';
type Pending = { hard: boolean } | 'restart';

const randomSeed = (): number => Math.floor(Math.random() * 0x100000000);

function readHard(): boolean {
  const v = readJSON<unknown>(PREF_KEY, null) as { hard?: unknown } | null;
  return v?.hard === true;
}

/** A checkbox: a form field that takes no text. */
function isCheckbox(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'checkbox';
}

/** Elements that answer Space / Enter themselves; the global hotkeys leave them alone. A disabled control answers nothing. */
function handlesActivationKeys(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  if (el.tagName === 'INPUT') return isCheckbox(el) && !(el as HTMLInputElement).disabled;
  return (el.tagName === 'BUTTON' && !(el as HTMLButtonElement).disabled) || el.tagName === 'SUMMARY' || (el.tagName === 'A' && el.hasAttribute('href'));
}

/**
 * Whether Space / Enter belong to the focused control rather than to the game. While an overlay card is shown,
 * a control outside it that took focus from a pointer press (`clickFocused`) gives the keys up to the card, so
 * the card's shortcut works and the key does not re-click that control. A control reached with the keyboard, or
 * one inside the card, keeps them; a control of the locked board (a tile, a key) never does.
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

/** A single typed character (a letter, possibly accented); named keys such as "Shift" are longer. */
const isCharacter = (key: string): boolean => [...key].length === 1 && key !== ' ';

export function WordGuessGame(props: ArcadeGameProps = {}) {
  const { embedded = false } = props;
  const t = useMessages(MESSAGES);
  const k = useKitMessages();
  const [lang] = useLang();
  const num = useCallback((n: number) => formatNumber(n, lang), [lang]);
  const [dental] = useDental();
  const rulesSections = useRulesSections();

  const restoredEnv = useRestoredSession<WordGuessSession>(GAME, SESSION_SCHEMA, isWordGuessSession);
  const [boot] = useState(() => {
    const data = restoredEnv?.data;
    return data && !data.play.over ? data : null;
  });
  const restored = boot;

  const [hard, setHard] = useState(() => (restored ? restored.play.hard : readHard()));
  const [play, setPlay] = useState<PlayState | null>(restored?.play ?? null);
  const [phase, setPhase] = useState<Phase>(restored ? 'paused' : 'idle');
  const [welcomeBack, setWelcomeBack] = useState(restored !== null);
  const [runKey, setRunKey] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finished, setFinished] = useState(false);
  const [lists, setLists] = useState<Partial<Record<WordLang, WordLists>>>({});
  const [loadFailed, setLoadFailed] = useState(false);
  /** The UI language for which the player chose to keep the round in its own language. */
  const [keptFor, setKeptFor] = useState<WordLang | null>(null);
  const [shownFor, setShownFor] = useState<string | null>(null);
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; tick: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const immersive = useImmersive(rootRef);

  // ── Word lists: the UI language and the language of the round in play ──
  const playLang = play?.lang;
  useEffect(() => {
    let alive = true;
    for (const l of new Set<WordLang>(playLang ? [lang, playLang] : [lang])) {
      loadWords(l).then(
        (w) => {
          if (!alive) return;
          setLists((prev) => (prev[l] ? prev : { ...prev, [l]: w }));
          setLoadFailed(false);
        },
        () => alive && setLoadFailed(true),
      );
    }
    return () => {
      alive = false;
    };
  }, [lang, playLang]);
  const uiWords = lists[lang];
  // A round is playable once the lists of ITS language are in (the UI language's lists may still be loading).
  const ready = playLang ? lists[playLang] !== undefined : uiWords !== undefined;

  const over = play?.over ?? false;
  const status = play ? roundStatus(play.round) : 'playing';
  const touched = play ? roundTouched(play.round) : false;
  const inProgress = play !== null && !over && phase !== 'idle';
  const hasRun = inProgress && (touched || play.solved > 0);
  const roundId = play ? `${runKey}:${play.solved}:${play.index}:${play.lang}` : '';
  const langMismatch = play !== null && !over && status === 'playing' && touched && play.lang !== lang && keptFor !== lang;
  const interactive = phase === 'live' && play !== null && !over && status === 'playing' && !pending && !finishOpen && !langMismatch && ready;
  const running = interactive;

  const gameStatus: ArcadeStatus = phase === 'idle' ? 'idle' : over ? 'gameOver' : phase === 'paused' || pending ? 'paused' : 'running';
  const seconds = useRunTimer(running, runKey, runKey === 0 && restored ? (restoredEnv?.seconds ?? 0) : 0);
  const score = play?.score ?? 0;

  const stats = useArcadeRun({
    gameId: GAME,
    status: gameStatus,
    score,
    seconds,
    runKey,
    outcome: () => (finished ? 'finished' : play && roundStatus(play.round) === 'won' ? 'win' : 'over'),
    ranked: true,
    props,
  });

  const savedAt = useSessionAutosave({
    gameId: GAME,
    schema: SESSION_SCHEMA,
    // Nothing worth saving before the first letter; a fresh or finished run drops the old save.
    enabled: (phase === 'live' || phase === 'paused') && !over && play !== null && (touched || play.solved > 0),
    discard: phase === 'idle' || over || play === null || (!touched && play.solved === 0),
    data: toSession(play ?? ({} as PlayState), seconds),
    seconds,
    score,
  });

  // A refusal message is shown for a moment, with a shake of the active row.
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), MESSAGE_MS);
    return () => window.clearTimeout(id);
  }, [notice]);

  // ── Run lifecycle ──────────────────────────────────────────
  const resetView = useCallback(() => {
    setPending(null);
    setWelcomeBack(false);
    setFinished(false);
    setShownFor(null);
    setHiddenFor(null);
    setKeptFor(null);
    setNotice(null);
    setRunKey((n) => n + 1);
  }, []);

  /** A new run in the UI language; needs its word lists. */
  const startRun = useCallback(
    (h: boolean) => {
      if (!uiWords) return;
      resetView();
      setPlay(newPlay({ lang, dental, hard: h, words: uiWords, seed: randomSeed() }));
      setPhase('live');
    },
    [uiWords, lang, dental, resetView],
  );

  const requestNew = useCallback(() => {
    if (hasRun) setPending('restart');
    else startRun(hard);
  }, [hasRun, startRun, hard]);

  const changeHard = useCallback(
    (h: boolean) => {
      if (hasRun) {
        setPending({ hard: h });
        return;
      }
      writeJSON(PREF_KEY, { hard: h });
      setHard(h);
    },
    [hasRun],
  );

  const confirmPending = useCallback(() => {
    if (!pending) return;
    if (pending === 'restart') startRun(hard);
    else {
      writeJSON(PREF_KEY, { hard: pending.hard });
      setHard(pending.hard);
      resetView();
      setPlay(null);
      setPhase('idle');
    }
  }, [pending, startRun, hard, resetView]);
  const cancelPending = useCallback(() => setPending(null), []);

  const togglePause = useCallback(() => {
    if (pending) return;
    setWelcomeBack(false);
    setPhase((p) => (p === 'live' ? 'paused' : p === 'paused' ? 'live' : p));
  }, [pending]);

  // Opening the rules pauses a live run; closing them leaves it paused.
  const onRulesOpen = useCallback((open: boolean) => {
    if (open) setPhase((p) => (p === 'live' ? 'paused' : p));
  }, []);

  const finishEarly = useCallback(() => {
    if (!play) return;
    setWelcomeBack(false);
    setPending(null);
    setFinished(true);
    setPlay(finish(play));
    setShownFor(roundId);
  }, [play, roundId]);

  const discardSave = useCallback(() => {
    clearSession(GAME);
    resetView();
    setPlay(null);
    setPhase('idle');
  }, [resetView]);

  // A restored run is checked once against the lists of its language (they may have changed since it was saved).
  const restoredChecked = useRef(false);
  const restoredWords = restored ? lists[restored.play.lang] : undefined;
  useEffect(() => {
    if (!restored || !restoredWords || restoredChecked.current) return;
    restoredChecked.current = true;
    if (!playFitsLists(restored.play, restoredWords)) discardSave();
  }, [restored, restoredWords, discardSave]);

  // The result / solved card waits a moment so the last guess is seen (finishing early shows it at once).
  const roundDone = play !== null && (over || status !== 'playing');
  useEffect(() => {
    if (!roundDone || finished) return;
    const id = window.setTimeout(() => setShownFor(roundId), RESULT_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [roundDone, finished, roundId]);

  // Leaving the tab pauses the game, so no clock runs unseen.
  useEffect(() => {
    if (phase !== 'live') return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') setPhase((p) => (p === 'live' ? 'paused' : p));
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase]);

  // A round nothing was typed in yet simply moves to the new UI language (the streak stays).
  useEffect(() => {
    if (!play || over || status !== 'playing' || touched || play.lang === lang || !uiWords) return;
    setPlay(switchLang(play, uiWords, lang, randomSeed()));
  }, [play, over, status, touched, lang, uiWords]);

  // ── Guessing ───────────────────────────────────────────────
  const refuse = useCallback((text: string) => setNotice((n) => ({ text, tick: (n?.tick ?? 0) + 1 })), []);

  const typeUnit = useCallback(
    (key: string, whole: boolean) => {
      if (interactive && play) setPlay(typeKey(play, key, whole));
    },
    [interactive, play],
  );
  const erase = useCallback(() => {
    if (interactive && play) setPlay(backspace(play));
  }, [interactive, play]);

  const send = useCallback(() => {
    if (!interactive || !play) return;
    const words = lists[play.lang];
    if (!words) return;
    const r = submit(play, words);
    if (r.result === 'ok') {
      setNotice(null);
      setPlay(r.state);
    } else if (r.result === 'short') refuse(t('msgShort'));
    else if (r.result === 'unknown') refuse(t('msgUnknown'));
    else if (r.result === 'hard-rule') {
      const v = hardViolation(play.round, play.round.current);
      refuse(v?.kind === 'place' ? t('msgHardPlace', { n: v.index + 1, unit: upper(v.unit) }) : t('msgHardUse', { unit: upper(v?.unit ?? '') }));
    }
  }, [interactive, play, lists, refuse, t]);

  const nextWord = useCallback(() => {
    if (!play || status !== 'won' || over) return;
    const words = lists[lang];
    if (!words) return;
    setPlay(nextRound(play, words, randomSeed(), lang));
    setShownFor(null);
    setHiddenFor(null);
    setKeptFor(null);
    setNotice(null);
  }, [play, status, over, lists, lang]);

  const keepLang = useCallback(() => {
    setKeptFor(lang);
    setWelcomeBack(false);
    setPhase((p) => (p === 'paused' ? 'live' : p));
  }, [lang]);

  const primary = useCallback(() => {
    if (phase === 'idle') startRun(hard);
    else if (over) startRun(hard);
    else if (langMismatch) keepLang();
    else if (phase === 'paused') togglePause();
    else if (status === 'won') nextWord();
  }, [phase, over, langMismatch, status, startRun, hard, keepLang, togglePause, nextWord]);

  const api = useRef({ primary, togglePause, confirmPending, cancelPending, pending, interactive, type: typeUnit, erase, send, fullscreen: false, phase, overlayUp: false });
  api.current = { primary, togglePause, confirmPending, cancelPending, pending, interactive, type: typeUnit, erase, send, fullscreen: immersive.active, phase, overlayUp: false };

  // The element a pointer press focused (a click on a key or a setup button); a key press or keyboard focus clears it.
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
      const a = api.current;
      // A checkbox is a form field but takes no text: the game keeps its keys (Space / Enter go through
      // `keyStaysOnControl` below, so a checkbox the keyboard reached still toggles with Space; a disabled one
      // passes Enter on to the card).
      const onCheckbox = isCheckbox(e.target);
      if (shouldIgnoreKey(e) && !(onCheckbox && !e.metaKey && !e.ctrlKey && !e.altKey)) return;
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
      // While a round is played, letters, Backspace and Enter belong to the guess and to nothing else.
      if (a.interactive) {
        if (e.key === 'Enter') {
          // A panel button the keyboard focused keeps its Enter; a key of the board, or a click-focused control, does not.
          const el = e.target as HTMLElement;
          if (handlesActivationKeys(el) && !el.closest('.arc-game__board') && el !== src.clickFocused) return;
          e.preventDefault();
          a.send();
          return;
        }
        if (e.key === 'Backspace') {
          e.preventDefault();
          a.erase();
          return;
        }
        if (isCharacter(e.key)) {
          a.type(e.key, false);
          return;
        }
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (keyStaysOnControl(e.target, a.overlayUp, src.clickFocused)) return;
        e.preventDefault();
        releaseFocus(e.target, src.clickFocused);
        a.primary();
      } else if (isKey(e, ['Escape'])) {
        e.preventDefault();
        if (a.fullscreen && a.phase !== 'live') return;
        a.togglePause();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ── View ───────────────────────────────────────────────────
  const best = Math.max(stats.best, score);
  const newBest = over && score > 0 && score > stats.bestBeforeRun;
  const marks = useMemo(() => (play ? bestMarks(play.round.guesses, play.round.marks) : new Map()), [play]);
  const emptyRound = useMemo(() => ({ answer: [], guesses: [], marks: [], current: [] }), []);
  const answerText = play ? upper(play.round.answer.join('')) : '';
  const fromName = play ? t(LANG_KEY[play.lang]) : '';
  const toName = t(LANG_KEY[lang]);
  const cardVisible = shownFor === roundId && hiddenFor !== roundId;
  const shake = notice?.tick ?? 0;

  const langCard: { title: string; message: string; actions: OverlayAction[] } = {
    title: t('langTitle'),
    message: t('langBody', { from: fromName, to: toName }),
    actions: [
      { label: t('langKeep', { from: fromName }), onClick: keepLang, primary: true, kbd: 'Space' },
      // A new run discards the streak: it asks first, as New game does.
      { label: t('langNew', { to: toName }), onClick: requestNew },
    ],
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
      message: loadFailed ? t('loadError') : !uiWords ? t('loading') : t(hard ? 'idleBodyHard' : 'idleBody'),
      actions: uiWords ? [{ label: k('start'), onClick: primary, primary: true, kbd: 'Space' }] : [],
    };
  } else if (over && play) {
    if (cardVisible) {
      const cleared = status === 'won' && !finished;
      const title = finished ? k('finishedEarly') : cleared ? t('clearedTitle') : t('lostTitle');
      const vars = { word: answerText, solved: num(play.solved), score: num(score) };
      const message = cleared ? t('clearedBody', vars) : t(newBest ? 'lostBodyBest' : 'lostBody', vars);
      overlay = {
        title,
        message,
        actions: [
          { label: t('playAgain'), onClick: () => startRun(hard), primary: true, kbd: 'Space' },
          { label: t('viewBoard'), onClick: () => setHiddenFor(roundId) },
        ],
      };
    }
  } else if (phase === 'paused') {
    overlay = langMismatch
      ? langCard
      : welcomeBack && play
        ? {
            title: k('welcomeBack'),
            message: t('welcomeBody', { solved: num(play.solved), score: num(score) }),
            actions: [
              { label: k('resume'), onClick: togglePause, primary: true, kbd: 'Space' },
              { label: k('newGame'), onClick: () => startRun(hard) },
            ],
          }
        : {
            title: k('paused'),
            message: t('pausedBody'),
            actions: [
              { label: k('resume'), onClick: togglePause, primary: true, kbd: 'Space' },
              { label: k('newGame'), onClick: requestNew },
            ],
          };
  } else if (langMismatch) {
    overlay = langCard;
  } else if (status === 'won' && play && cardVisible) {
    const tries = play.round.guesses.length;
    const points = wordScore({ tries, streak: play.solved, hard: play.hard });
    overlay = {
      title: t('solvedTitle'),
      message: t('solvedBody', { tries: num(tries), points: num(points), solved: num(play.solved) }),
      actions: [
        { label: t('nextWord'), onClick: nextWord, primary: true, kbd: 'Space' },
        { label: t('viewBoard'), onClick: () => setHiddenFor(roundId) },
      ],
    };
  }

  // The key handler lets the card take Space / Enter from a click-focused control (see keyStaysOnControl).
  api.current.overlayUp = overlay !== null;

  const keyRows: [string, string][] = [
    ['A–Z', t('keyType')],
    ['Backspace', t('keyBack')],
    ['Enter', t('keyGuess')],
    ['Esc', t('keyPause')],
  ];
  const tryNumber = play ? Math.min(MAX_TRIES, play.round.guesses.length + (status === 'playing' ? 1 : 0)) : 0;
  const shownNotice = over && play ? t('msgWord', { word: answerText }) : (notice?.text ?? '');

  return (
    <div ref={rootRef} className={`arc-game ${styles.game}`} style={{ '--game-color': 'var(--game-wordguess)' } as CSSProperties}>
      {!embedded && (
        <header className="arc-game__head">
          <div>
            <h1 className="arc-game__title">{gameName(GAME, lang)}</h1>
            <p className="arc-game__sub">{t('subtitle')}</p>
          </div>
        </header>
      )}

      <StatPanel
        status={gameStatus}
        items={[
          // Game-local labels: short enough for the 375 px strip (11 px capitals, five equal columns).
          { label: t('statScore'), value: num(score) },
          { label: t('statBest'), value: num(best), highlight: newBest },
          { label: t('statStreak'), value: num(play?.solved ?? 0) },
          { label: t('statTry'), value: `${num(tryNumber)}/${num(MAX_TRIES)}` },
          { label: k('time'), value: formatClock(seconds) },
        ]}
      />

      <div className={styles.layout}>
        <div className={styles.boardCol}>
          <div className={`arc-game__board arc-board-tap ${styles.boardWrap}`} data-testid="wordguess-frame" data-dental={dental ? 'true' : 'false'}>
            <ToothFrame>
              <GuessGrid round={play?.round ?? emptyRound} shakeTick={shake} />
            </ToothFrame>
            <p className={styles.notice} role="status" aria-live="polite" data-testid="wordguess-notice">
              {shownNotice}
            </p>
            <Keyboard
              lang={play?.lang ?? lang}
              marks={marks}
              onUnit={(unit) => typeUnit(unit, true)}
              onEnter={send}
              onBackspace={erase}
            />
            {overlay && <GameOverlay {...overlay} />}
          </div>
        </div>

        <aside className={styles.side}>
          <section className="arc-panel">
            <h2 className="arc-panel__title">{t('panelGame')}</h2>
            <div className={styles.buttons}>
              <button
                type="button"
                className="arc-btn arc-btn--primary"
                onClick={phase === 'live' || phase === 'paused' ? (over ? () => startRun(hard) : togglePause) : primary}
                disabled={pending !== null || (phase === 'idle' && !uiWords)}
              >
                {over ? t('playAgain') : phase === 'live' ? k('pause') : phase === 'paused' ? k('resume') : k('start')}
              </button>
              <button type="button" className="arc-btn" onClick={requestNew} disabled={phase === 'idle' || pending !== null}>
                {k('newGame')}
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
            <h2 className="arc-panel__title">{t('panelSetup')}</h2>
            <Setup hard={play && phase !== 'idle' ? play.hard : hard} onChange={changeHard} disabled={pending !== null} />
            <p className={styles.note}>{t('noteScore', { max: num(MAX_SCORE) })}</p>
            {(play?.lang ?? lang) === 'hu' && <p className={styles.note}>{t('noteHu')}</p>}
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

export default WordGuessGame;
