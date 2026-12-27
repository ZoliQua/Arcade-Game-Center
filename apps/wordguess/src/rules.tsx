import type { ReactNode } from 'react';
import { formatNumber, useDental, useIsTouch, useKitMessages, useLang, useMessages, type RulesSection } from './arcade';
import { MARK_KEY, MARK_SYMBOL, MESSAGES } from './i18n';
import { DIAGRAM } from './logic/example';
import { toLetters } from './logic/letters';
import { markGuess } from './logic/mark';
import { MAX_SCORE, wordScore } from './logic/scoring';
import styles from './WordGuessGame.module.css';

/** The streak at which the multiplier reaches its ×3 ceiling. */
const TOP_STREAK = 21;

/** Source form of the MPL-2.0 Hungarian list. */
const WORDS_SOURCE = 'https://github.com/ZoliQua/Word-Guess-Game/tree/main/src/words';

/** A row of five tiles: the guess with its three marks, each with its symbol (never colour alone). */
export function GuessDiagram() {
  const m = useMessages(MESSAGES);
  const [lang] = useLang();
  const [dental] = useDental();
  const { guess, answer } = DIAGRAM[lang];
  const units = toLetters(guess, lang);
  const marks = markGuess(units, toLetters(answer, lang));
  const spoken = units.map((u, i) => `${u.toUpperCase()}: ${m(MARK_KEY[marks[i]!])}`).join('; ');
  const vars = { guess: guess.toUpperCase(), answer: answer.toUpperCase() };
  return (
    <figure style={{ margin: '8px 0' }} data-dental={dental ? 'true' : 'false'} className={styles.diagram}>
      <div className={styles.row} role="img" aria-label={m('rulesDiagramLabel', { ...vars, marks: spoken })} data-testid="wordguess-diagram" style={{ maxWidth: 260, margin: '0 auto' }}>
        {units.map((u, i) => (
          <div key={i} className={styles.tile} data-mark={marks[i]} data-filled data-len={u.length} data-testid="wordguess-diagram-tile">
            {u.toUpperCase()}
            <span className={styles.mark} aria-hidden="true">
              {MARK_SYMBOL[marks[i]!]}
            </span>
          </div>
        ))}
      </div>
      <figcaption style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-dim)', marginTop: 6 }}>{m('rulesDiagramCaption', vars)}</figcaption>
    </figure>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- the diagram and its hook belong together
export function useRulesSections(): RulesSection[] {
  const m = useMessages(MESSAGES);
  const k = useKitMessages();
  const [lang] = useLang();
  const touch = useIsTouch();
  const num = (n: number) => formatNumber(n, lang);
  const ios = typeof navigator !== 'undefined' && /iP(hone|od)/.test(navigator.userAgent);

  const mobile: ReactNode = (
    <ul>
      <li>{m('rulesMobileTap')}</li>
      <li>{m('rulesMobileFs')}</li>
      {ios && <li>{k('iosHomeScreenTip')}</li>}
    </ul>
  );

  return [
    {
      id: 'goal',
      body: (
        <>
          <p>{m('rulesGoal')}</p>
          <GuessDiagram />
        </>
      ),
    },
    { id: 'play', body: <p>{touch ? m('rulesPlayTouch') : m('rulesPlayKeys')}</p> },
    {
      id: 'rules',
      body: (
        <>
          <ul>
            <li>{m('rulesMarkRight')}</li>
            <li>{m('rulesMarkElsewhere')}</li>
            <li>{m('rulesMarkAbsent')}</li>
            <li>{m('rulesRepeat')}</li>
            <li>{m('rulesWords')}</li>
            <li>{m('rulesHard')}</li>
            <li>{m('rulesRun')}</li>
          </ul>
          {lang === 'hu' && <p data-testid="wordguess-rules-digraph">{m('rulesDigraph')}</p>}
          <h4 data-testid="wordguess-rules-lists">{m('rulesListsTitle')}</h4>
          <ul>
            <li>{m('rulesListsScowl')}</li>
            <li>
              {m('rulesListsIspell')}{' '}
              <a href={WORDS_SOURCE} target="_blank" rel="noopener noreferrer">
                {WORDS_SOURCE}
              </a>
            </li>
            <li>{m('rulesListsWortliste')}</li>
            <li>{m('rulesListsOwn')}</li>
          </ul>
        </>
      ),
    },
    {
      id: 'scoring',
      body: (
        <>
          <p>{m('rulesScoreIntro')}</p>
          <ul>
            {[1, 2, 3, 4, 5, 6].map((tries) => (
              <li key={tries}>
                {m('rulesScoreTries', {
                  tries: num(tries),
                  first: num(wordScore({ tries, streak: 1, hard: false })),
                  top: num(wordScore({ tries, streak: TOP_STREAK, hard: false })),
                })}
              </li>
            ))}
          </ul>
          <p>{m('rulesScoreHard', { points: num(wordScore({ tries: 1, streak: 1, hard: true })) })}</p>
          <p>{m('rulesScoreZero', { cap: num(MAX_SCORE) })}</p>
        </>
      ),
    },
    { id: 'dental', body: <p>{m('rulesDentalText')}</p> },
    { id: 'mobile', body: mobile },
  ];
}
