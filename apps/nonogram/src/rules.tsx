import type { ReactNode } from 'react';
import { formatNumber, useDental, useIsTouch, useKitMessages, useLang, useMessages, type RulesSection } from './arcade';
import { MESSAGES } from './i18n';
import { BASE_POINTS, HINT_PENALTY, MAX_SCORE, MISTAKE_PENALTY, nonogramScore, PAR_MINUTES } from './logic/scoring';
import { SIZES } from './pictures/types';

/** The worked example: a line of 5 cells with the clue 3. */
export const DIAGRAM_SIZE = 5;
export const DIAGRAM_CLUE = 3;
/** Where the 3-block can start: 0, 1 or 2. The one cell all of them cover is the middle one. */
const STARTS = [0, 1, 2] as const;
const FORCED = 2;

const S = 26;
const S2 = 12;
const LABEL_W = 26;

/**
 * One line of five cells with the clue 3, then the three places the block of three can sit. They all
 * cover the middle cell, so only that cell is certain: a solid block, while the others stay open (a
 * "?"), and the possible placements are dashed outlines. One flat svg, no nested svg.
 */
export function LineDiagram() {
  const m = useMessages(MESSAGES);
  const [dental] = useDental();
  const paper = dental ? '#f6fbfb' : '#ffffff';
  const line = dental ? '#7fb7bf' : '#8a93a8';
  const ink = dental ? '#12343b' : '#1b1d27';
  const solid = dental ? '#f1e8cb' : '#2b3350';
  const edge = dental ? '#1f6f7d' : '#2b3350';
  const ghost = dental ? '#cde8ec' : '#dbe4ff';
  const w = LABEL_W + DIAGRAM_SIZE * S;
  const rowsTop = S + 10;
  const h = rowsTop + STARTS.length * (S2 + 4);
  return (
    <figure style={{ margin: '8px 0' }}>
      <svg
        viewBox={`-3 -3 ${w + 6} ${h + 6}`}
        role="img"
        aria-label={m(dental ? 'rulesDiagramLabelDental' : 'rulesDiagramLabel')}
        style={{ width: '100%', maxWidth: 260, margin: '0 auto', display: 'block' }}
        data-testid="nonogram-line-diagram"
      >
        <text x={LABEL_W - 6} y={S / 2} textAnchor="end" dominantBaseline="central" fontSize={16} fontWeight={800} fill={ink}>
          {DIAGRAM_CLUE}
        </text>
        {Array.from({ length: DIAGRAM_SIZE }, (_, c) => {
          const forced = c === FORCED;
          return (
            <g key={c} data-diagram={forced ? 'forced' : 'open'} data-c={c}>
              <rect x={LABEL_W + c * S} y={0} width={S} height={S} fill={paper} stroke={line} strokeWidth={1} />
              {forced ? (
                <rect
                  data-solid="true"
                  x={LABEL_W + c * S + 3}
                  y={3}
                  width={S - 6}
                  height={S - 6}
                  rx={dental ? 8 : 2}
                  fill={solid}
                  stroke={edge}
                  strokeWidth={dental ? 2 : 0}
                />
              ) : (
                <text x={LABEL_W + c * S + S / 2} y={S / 2} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700} fill={ink}>
                  ?
                </text>
              )}
            </g>
          );
        })}
        {STARTS.map((start, p) =>
          Array.from({ length: DIAGRAM_CLUE }, (_, i) => {
            const c = start + i;
            return (
              <g key={`${p}-${c}`} data-diagram="placed" data-p={p} data-c={c}>
                <rect
                  x={LABEL_W + c * S + 3}
                  y={rowsTop + p * (S2 + 4)}
                  width={S - 6}
                  height={S2}
                  rx={2}
                  fill={ghost}
                  stroke={edge}
                  strokeWidth={1.2}
                  strokeDasharray="3 2"
                />
              </g>
            );
          }),
        )}
      </svg>
      <figcaption style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-dim)' }}>{m('rulesDiagramCaption')}</figcaption>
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
      <li>{m('rulesMobileLong')}</li>
      <li>{m('rulesMobileScroll')}</li>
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
          <LineDiagram />
        </>
      ),
    },
    { id: 'play', body: <p>{touch ? m('rulesPlayTouch') : m('rulesPlayKeys')}</p> },
    {
      id: 'rules',
      body: (
        <ul>
          <li>{m('rulesClues')}</li>
          <li>{m('rulesExample')}</li>
          <li>{m('rulesStroke')}</li>
          <li>{m('rulesUnique')}</li>
          <li>{m('rulesCheck', { mistake: num(MISTAKE_PENALTY) })}</li>
          <li>{m('rulesHints', { hint: num(HINT_PENALTY) })}</li>
          <li>{m('rulesUndo')}</li>
        </ul>
      ),
    },
    {
      id: 'scoring',
      body: (
        <>
          <p>{m('rulesScoreIntro')}</p>
          <ul>
            {SIZES.map((size) => (
              <li key={size}>
                {m('rulesScoreSize', {
                  size,
                  base: num(nonogramScore({ size, seconds: PAR_MINUTES[size] * 60, mistakes: 0, hints: 0 })),
                  par: num(PAR_MINUTES[size]),
                  min: num(Math.round(BASE_POINTS[size] / 4)),
                })}
              </li>
            ))}
          </ul>
          <p>{m('rulesScorePenalty', { mistake: num(MISTAKE_PENALTY), hint: num(HINT_PENALTY) })}</p>
          <p>{m('rulesScoreZero', { cap: num(MAX_SCORE) })}</p>
        </>
      ),
    },
    { id: 'dental', body: <p>{m('rulesDentalText')}</p> },
    { id: 'mobile', body: mobile },
  ];
}
