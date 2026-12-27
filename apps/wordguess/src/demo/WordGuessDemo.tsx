import { useEffect, useMemo, useRef, useState } from 'react';
import { useDental, useLang, type ArcadeDemoProps } from '../arcade';
import { GuessGrid } from '../components/GuessGrid';
import { ToothFrame } from '../components/ToothFrame';
import type { WordLang } from '../logic/letters';
import { newPlay, roundStatus, submit, type, type PlayState } from '../logic/play';
import { seededRng } from '../logic/rng';
import { narrow, pickGuess, wordsFrom } from '../logic/solver';
import { loadWords, type WordLists } from '../logic/words';
import styles from '../WordGuessGame.module.css';

/** One letter every 150 ms. */
export const DEMO_TYPE_MS = 150;
/** A pause after a guess, so the marks can be read. */
export const DEMO_READ_MS = 750;
/** The finished round stays on screen for a moment, then the next one starts. */
export const DEMO_RESTART_MS = 2400;

type Solver = { candidates: string[][]; tried: Set<string>; plan: string[] | null };
/**
 * The demo's guesses are on show on the landing page, so it picks only from the hand-curated lists (answers and
 * dental words), never from the whole accepted list. The answer is always one of them, so a consistent guess exists.
 */
const curatedSets = new WeakMap<WordLists, Set<string>>();
function curated(words: WordLists): Set<string> {
  let set = curatedSets.get(words);
  if (!set) {
    set = new Set([...words.answers, ...words.dental].map((units) => units.join('|')));
    curatedSets.set(words, set);
  }
  return set;
}
const freshSolver = (words: WordLists): Solver => ({ candidates: wordsFrom(curated(words)), tried: new Set(), plan: null });

/**
 * Attract mode for the portal landing page: an autopilot plays the real engine in the UI language's lists
 * (the dental list in dental mode). Each guess is an answer or dental word consistent with every mark so far that
 * covers the most untried common letters; the round restarts after its result. No input, no stats, no saves;
 * frozen while `active` is false.
 */
export function WordGuessDemo({ active = true }: ArcadeDemoProps) {
  const [lang] = useLang();
  const [dental] = useDental();
  const [loaded, setLoaded] = useState<{ lang: WordLang; words: WordLists } | null>(null);
  const [play, setPlay] = useState<PlayState | null>(null);
  const [round, setRound] = useState(0);
  const solver = useRef<Solver | null>(null);
  const rngRef = useRef<() => number>();
  if (!rngRef.current) rngRef.current = seededRng((Date.now() ^ 0x77d3) >>> 0);
  const rng = rngRef.current;

  useEffect(() => {
    let alive = true;
    loadWords(lang).then(
      (words) => alive && setLoaded({ lang, words }),
      () => undefined, // a decoration: without lists it simply stays an empty grid
    );
    return () => {
      alive = false;
    };
  }, [lang]);

  const words = loaded?.lang === lang ? loaded.words : null;

  /** A new round (the first one, or after a language or dental change). */
  const begin = useMemo(
    () => (list: WordLists, forLang: WordLang) => {
      solver.current = freshSolver(list);
      setPlay(newPlay({ lang: forLang, dental, hard: false, words: list, seed: Math.floor(rng() * 0x100000000) }));
    },
    [dental, rng],
  );
  useEffect(() => {
    if (words) {
      begin(words, lang);
      setRound(0);
    }
  }, [words, lang, begin]);

  const status = play ? roundStatus(play.round) : 'playing';
  const done = play !== null && (play.over || status !== 'playing');

  useEffect(() => {
    if (!active || !words || !play) return;
    const reading = !done && play.round.current.length === 0 && play.round.guesses.length > 0;
    const id = window.setTimeout(
      () => {
        const s = solver.current;
        if (done || !s) {
          begin(words, lang);
          setRound((r) => r + 1);
          return;
        }
        if (play.round.current.length < 5) {
          s.plan ??= pickGuess(s.candidates, s.tried, rng);
          setPlay(type(play, s.plan[play.round.current.length]!, true));
          return;
        }
        const guess = play.round.current;
        const r = submit(play, words);
        if (r.result !== 'ok') return;
        const marks = r.state.round.marks[r.state.round.marks.length - 1]!;
        s.candidates = narrow(s.candidates, guess, marks);
        for (const unit of guess) s.tried.add(unit);
        s.plan = null;
        setPlay(r.state);
      },
      done ? DEMO_RESTART_MS : reading ? DEMO_READ_MS : DEMO_TYPE_MS,
    );
    return () => window.clearTimeout(id);
  }, [active, words, play, done, lang, begin, rng]);

  const emptyRound = useMemo(() => ({ answer: [], guesses: [], marks: [], current: [] }), []);

  return (
    <div className={`arc-demo ${styles.demo}`} aria-hidden="true" data-round={round} data-result={status}>
      <div className={styles.demoFrame}>
        <ToothFrame>
          <GuessGrid round={play?.round ?? emptyRound} shakeTick={0} />
        </ToothFrame>
      </div>
    </div>
  );
}

export default WordGuessDemo;
