import type { ReactNode } from 'react';
import { formatNumber, Molar, useDental, useIsTouch, useKitMessages, useLang, useMessages, type RulesSection } from './arcade';
import { DIFFICULTY_KEY, MESSAGES } from './i18n';
import { DIFFICULTIES } from './logic/grid';
import { HINT_PENALTY, MAX_SCORE, MISTAKE_PENALTY, PAR_MINUTES, sudokuScore } from './logic/scoring';

/** A solved grid for the diagram (row-major, 81 digits). */
const SOLVED =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const digitAt = (r: number, c: number) => Number(SOLVED[r * 9 + c]);

/** The empty cell where the diagram's row, column and box cross: the middle of the grid. */
export const DIAGRAM_CELL = { r: 4, c: 4 } as const;
export const DIAGRAM_DIGIT = digitAt(DIAGRAM_CELL.r, DIAGRAM_CELL.c);

const S = 16;
const N = 9;

const inBox = (r: number, c: number) => Math.floor(r / 3) === Math.floor(DIAGRAM_CELL.r / 3) && Math.floor(c / 3) === Math.floor(DIAGRAM_CELL.c / 3);
const inUnit = (r: number, c: number) => r === DIAGRAM_CELL.r || c === DIAGRAM_CELL.c || inBox(r, c);

/**
 * One row, one column and one 3×3 box crossing at an empty cell: all three hold 1–9 except the same
 * digit, so that digit goes there. Cells outside the three units stay blank. One flat svg, with only
 * the (dental) molar nested, pinned to its own size because the kit styles every svg in the dialog
 * `height: auto`.
 */
export function UnitsDiagram() {
  const m = useMessages(MESSAGES);
  const [dental] = useDental();
  const paper = '#ffffff';
  const shade = dental ? '#cde8ec' : '#dbe4ff';
  const line = dental ? '#7fb7bf' : '#8a93a8';
  const thick = dental ? '#1f6f7d' : '#2b3350';
  const ink = dental ? '#12343b' : '#1b1d27';
  const cells = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const target = r === DIAGRAM_CELL.r && c === DIAGRAM_CELL.c;
      const unit = inUnit(r, c);
      cells.push(
        <g key={`${r}-${c}`} data-diagram={target ? 'missing' : unit ? 'digit' : 'blank'} data-r={r} data-c={c}>
          <rect x={c * S} y={r * S} width={S} height={S} fill={unit ? shade : paper} stroke={line} strokeWidth={0.6} />
          {unit && !target && (
            <text x={c * S + S / 2} y={r * S + S / 2} textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700} fill={ink}>
              {digitAt(r, c)}
            </text>
          )}
        </g>,
      );
    }
  }
  const tx = DIAGRAM_CELL.c * S;
  const ty = DIAGRAM_CELL.r * S;
  return (
    <figure style={{ margin: '8px 0' }}>
      <svg
        viewBox={`-3 -3 ${N * S + 6} ${N * S + 6}`}
        role="img"
        aria-label={m(dental ? 'rulesDiagramLabelDental' : 'rulesDiagramLabel', { digit: DIAGRAM_DIGIT })}
        style={{ width: '100%', maxWidth: 260, margin: '0 auto', display: 'block' }}
        data-testid="sudoku-units-diagram"
      >
        {cells}
        {/* The 3×3 box lines. */}
        {[0, 3, 6, 9].map((i) => (
          <g key={i} stroke={thick} strokeWidth={i === 0 || i === 9 ? 2 : 1.6}>
            <line x1={i * S} y1={0} x2={i * S} y2={N * S} />
            <line x1={0} y1={i * S} x2={N * S} y2={i * S} />
          </g>
        ))}
        {dental && (
          <g transform={`translate(${tx} ${ty})`} data-diagram="molar">
            <Molar size={S} style={{ width: S, height: S, maxWidth: 'none', opacity: 0.55 }} />
          </g>
        )}
        {/* The empty cell: a dashed frame and a question mark (shapes, not colour). */}
        <rect x={tx + 1} y={ty + 1} width={S - 2} height={S - 2} fill="none" stroke={ink} strokeWidth={1.4} strokeDasharray="3 2" />
        <text x={tx + S / 2} y={ty + S / 2} textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={800} fill={ink}>
          ?
        </text>
      </svg>
      <figcaption style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-dim)' }}>{m('rulesDiagramCaption', { digit: DIAGRAM_DIGIT })}</figcaption>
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
  const name = (d: (typeof DIFFICULTIES)[number]) => m(DIFFICULTY_KEY[d]);

  const mobile: ReactNode = (
    <ul>
      <li>{m('rulesMobileTap')}</li>
      <li>{m('rulesMobileNotes')}</li>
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
          <UnitsDiagram />
        </>
      ),
    },
    { id: 'play', body: <p>{touch ? m('rulesPlayTouch') : m('rulesPlayKeys')}</p> },
    {
      id: 'rules',
      body: (
        <ul>
          <li>{m('rulesUnits')}</li>
          <li>{m('rulesUnique')}</li>
          <li>{m('rulesLevels', { easy: name('easy'), medium: name('medium'), hard: name('hard'), expert: name('expert') })}</li>
          <li>{m('rulesNotes')}</li>
          <li>{m('rulesCheck', { mistake: num(MISTAKE_PENALTY), hint: num(HINT_PENALTY) })}</li>
        </ul>
      ),
    },
    {
      id: 'scoring',
      body: (
        <>
          <p>{m('rulesScoreIntro')}</p>
          <ul>
            {DIFFICULTIES.map((d) => (
              <li key={d}>
                {m('rulesScoreLevel', {
                  level: name(d),
                  base: num(sudokuScore({ difficulty: d, seconds: PAR_MINUTES[d] * 60, mistakes: 0, hints: 0 })),
                  par: num(PAR_MINUTES[d]),
                  min: num(sudokuScore({ difficulty: d, seconds: 1e9, mistakes: 0, hints: 0 })),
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
