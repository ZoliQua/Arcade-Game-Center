import { useMemo, type ReactNode } from 'react';
import { formatNumber, useDental, useIsTouch, useKitMessages, useLang, useMessages, type DuelDifficulty, type RulesSection } from './arcade';
import { DieView } from './components/DieView';
import { MESSAGES, MODE_KEY, ROW_KEY } from './i18n';
import { DIAGRAM_FIRST, DIAGRAM_HELD, DIAGRAM_ROWS, DIAGRAM_SECOND } from './logic/diagram';
import type { Dice } from './logic/dice';
import { MAX_SCORE, maxSheetTotal, WIN_BONUS } from './logic/scoring';
import { rowScore, UPPER_BONUS, UPPER_BONUS_AT } from './logic/sheet';
import styles from './rules.module.css';

const LEVELS: readonly DuelDifficulty[] = ['easy', 'medium', 'hard'];

const DIE = 26;
const STEP = 30;
const X0 = 5;
const faces = (dice: Dice, held: readonly boolean[] | null, dental: boolean, y: number, m: (k: 'heldTag') => string, panel: string): ReactNode => (
  <g data-diagram={panel}>
    {dice.map((face, i) => {
      const isHeld = held?.[i] === true;
      const top = isHeld ? y - 8 : y;
      return (
        <g key={i} data-die={i} data-face={face} data-held={isHeld || undefined}>
          <svg x={X0 + i * STEP} y={top} width={DIE} height={DIE} viewBox="0 0 100 100" className={`${isHeld ? styles.held : ''} ${dental ? styles.dental : ''}`} style={{ overflow: 'visible' }}>
            <DieView face={face} dental={dental} />
          </svg>
          {isHeld && (
            <text x={X0 + i * STEP + DIE / 2} y={top - 3} textAnchor="middle" className={styles.tag}>
              {m('heldTag')}
            </text>
          )}
        </g>
      );
    })}
  </g>
);

/** One roll, a hold, and the sheet preview for the final dice (every number from the real row scoring). */
export function RollDiagram() {
  const m = useMessages(MESSAGES);
  const [dental] = useDental();
  return (
    <figure style={{ margin: '8px 0' }}>
      <svg viewBox="0 0 160 150" role="img" aria-label={m(dental ? 'rulesDiagramLabelDental' : 'rulesDiagramLabel')} className={styles.diagram}>
        {faces(DIAGRAM_FIRST, DIAGRAM_HELD, dental, 16, m, 'first')}
        <path d="M80 50 L80 60 M75 56 L80 61 L85 56" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
        {faces(DIAGRAM_SECOND, null, dental, 66, m, 'second')}
        <g data-diagram="sheet">
          {DIAGRAM_ROWS.map((row, i) => {
            const y = 104 + i * 15;
            return (
              <g key={row} data-row={row} data-score={rowScore(row, DIAGRAM_SECOND)}>
                <rect x={5} y={y} width={150} height={13} rx={3} fill="none" stroke="currentColor" strokeWidth={0.8} strokeDasharray="3 2" />
                <text x={10} y={y + 9.2} className={styles.row}>
                  {m(ROW_KEY[row])}
                </text>
                <text x={150} y={y + 9.2} textAnchor="end" className={styles.row}>
                  +{rowScore(row, DIAGRAM_SECOND)}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      <figcaption style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-dim)' }}>
        {m(dental ? 'rulesDiagramCaptionDental' : 'rulesDiagramCaption')}
      </figcaption>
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
  const maxSheet = useMemo(maxSheetTotal, []);

  const mobile: ReactNode = (
    <ul>
      <li>{m('rulesMobileTap')}</li>
      <li>{m('rulesMobileRow')}</li>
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
          <RollDiagram />
        </>
      ),
    },
    { id: 'play', body: <p>{touch ? m('rulesPlayTouch') : m('rulesPlayKeys')}</p> },
    {
      id: 'rules',
      body: (
        <>
          <p>{m('rulesTurn')}</p>
          <p>{m('rulesFill')}</p>
          <ul>
            <li>{m('rulesRowUpper')}</li>
            <li>{m('rulesRowPair')}</li>
            <li>{m('rulesRowThree')}</li>
            <li>{m('rulesRowFull')}</li>
            <li>{m('rulesRowSmall', { n: num(rowScore('small', [1, 2, 3, 4, 5])) })}</li>
            <li>{m('rulesRowLarge', { n: num(rowScore('large', [2, 3, 4, 5, 6])) })}</li>
            <li>{m('rulesRowPoker', { n: num(rowScore('poker', [6, 6, 6, 6, 6])) })}</li>
            <li>{m('rulesRowChance')}</li>
          </ul>
          <p>{m('rulesBonus', { at: num(UPPER_BONUS_AT), bonus: num(UPPER_BONUS) })}</p>
        </>
      ),
    },
    {
      id: 'scoring',
      body: (
        <>
          <p>{m('rulesScoreSolo', { max: num(maxSheet) })}</p>
          <ul>
            {LEVELS.map((level) => (
              <li key={level}>{m('rulesScoreLevel', { level: m(MODE_KEY[level]), bonus: num(WIN_BONUS[level]) })}</li>
            ))}
          </ul>
          <p>{m('rulesScoreZero', { cap: num(MAX_SCORE) })}</p>
        </>
      ),
    },
    { id: 'dental', body: <p>{m('rulesDentalText')}</p> },
    { id: 'mobile', body: mobile },
  ];
}
