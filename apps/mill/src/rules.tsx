import { useId, type ReactNode } from 'react';
import { formatNumber, useDental, useIsTouch, useKitMessages, useLang, useMessages, type DuelDifficulty, type RulesSection } from './arcade';
import { PieceView } from './components/PieceView';
import { MESSAGES, OPPONENT_KEY } from './i18n';
import type { Side } from './logic/board';
import { DIAGRAM_DARK, DIAGRAM_LIGHT, DIAGRAM_SLIDE } from './logic/diagram';
import { POINT_XY } from './logic/layout';
import { MAX_SCORE, millScore } from './logic/scoring';

const LEVELS: readonly DuelDifficulty[] = ['easy', 'medium', 'hard'];

/** One lattice cell of the diagram's 7 × 7 boards, and the gap between the two boards. */
const U = 14;
const SIZE = 7 * U;
const GAP = 22;
/** A piece fills this share of its cell. */
const PIECE = 0.78;
const at = (p: number) => ({ x: (POINT_XY[p][0] + 0.5) * U, y: (POINT_XY[p][1] + 0.5) * U });

/** The dark piece wearing the ring in the right-hand board. */
const RING_POINT = 10;

const piecesAt = (after: boolean): [number, Side][] => [
  ...DIAGRAM_LIGHT.map((p): [number, Side] => [after && p === DIAGRAM_SLIDE.from ? DIAGRAM_SLIDE.to : p, 'light']),
  ...DIAGRAM_DARK.map((p): [number, Side] => [p, 'dark']),
];

function Piece({ point, side, dental }: { point: number; side: Side; dental: boolean }) {
  const c = at(point);
  const size = U * PIECE;
  return (
    <svg x={c.x - size / 2} y={c.y - size / 2} width={size} height={size} viewBox="0 0 100 100" data-piece-box="" data-point={point} style={{ height: `${size}px`, maxWidth: 'none' }}>
      <PieceView side={side} dental={dental} style={{ width: '100%', height: '100%' }} />
    </svg>
  );
}

function PanelView({ x0, after, dental, wood, line, arrowId }: { x0: number; after: boolean; dental: boolean; wood: string; line: string; arrowId: string }) {
  const from = at(DIAGRAM_SLIDE.from!);
  const to = at(DIAGRAM_SLIDE.to);
  const a = at(0);
  const b = at(2);
  const ring = at(RING_POINT);
  return (
    <g transform={`translate(${x0} 0)`} data-diagram={after ? 'after' : 'before'}>
      <rect x={0} y={0} width={SIZE} height={SIZE} fill={wood} stroke={line} strokeWidth={1.5} rx={3} />
      <g fill="none" stroke={line} strokeWidth={0.9} strokeLinecap="round">
        {[0, 1, 2].map((o) => (
          <rect key={o} x={(o + 0.5) * U} y={(o + 0.5) * U} width={(6 - 2 * o) * U} height={(6 - 2 * o) * U} />
        ))}
        {[1, 3, 5, 7].map((i) => (
          <line key={i} x1={at(i).x} y1={at(i).y} x2={at(16 + i).x} y2={at(16 + i).y} />
        ))}
      </g>
      {after && (
        // The closed mill: a dashed bar with a dark casing along the top line.
        <g data-diagram="mill">
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#1b1410" strokeWidth={5} strokeLinecap="round" />
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#ffd23f" strokeWidth={3} strokeDasharray="4 2" />
        </g>
      )}
      {piecesAt(after).map(([p, side]) => (
        <Piece key={`${p}-${side}`} point={p} side={side} dental={dental} />
      ))}
      {after ? (
        // The piece that may be taken: a dashed ring, as on the real board.
        <circle data-diagram="removable" data-point={RING_POINT} cx={ring.x} cy={ring.y} r={U * 0.46} fill="none" stroke="#b3261e" strokeWidth={1.8} strokeDasharray="3 2" />
      ) : (
        // Before the move: an arrow along the line into the empty corner, and a dot on that corner.
        <g data-diagram="slide" color="#ffd23f">
          <line x1={from.x} y1={from.y - U * 0.45} x2={to.x} y2={to.y + U * 0.5} stroke="#1b1410" strokeWidth={4} strokeLinecap="round" />
          <line x1={from.x} y1={from.y - U * 0.45} x2={to.x} y2={to.y + U * 0.5} stroke="#ffd23f" strokeWidth={2} strokeLinecap="round" markerEnd={`url(#${arrowId})`} />
          <circle cx={to.x} cy={to.y} r={U * 0.12} fill="#ffd23f" stroke="#1b1410" strokeWidth={1} />
        </g>
      )}
    </g>
  );
}

export function SlideDiagram() {
  const m = useMessages(MESSAGES);
  const [dental] = useDental();
  const arrowId = `mill-arrow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const wood = dental ? '#bfe3ea' : '#d8b77c';
  const line = dental ? '#1f5560' : '#4a3218';
  const width = SIZE * 2 + GAP;
  const mid = SIZE + GAP / 2;
  return (
    <figure style={{ margin: '8px 0' }}>
      <svg
        viewBox={`-2 -2 ${width + 4} ${SIZE + 4}`}
        role="img"
        aria-label={m(dental ? 'rulesDiagramLabelDental' : 'rulesDiagramLabel')}
        style={{ width: '100%', maxWidth: 320, margin: '0 auto', display: 'block' }}
      >
        <defs>
          <marker id={arrowId} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4" markerHeight="4" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill="#ffd23f" stroke="#1b1410" strokeWidth={1.5} />
          </marker>
        </defs>
        <PanelView x0={0} after={false} dental={dental} wood={wood} line={line} arrowId={arrowId} />
        <PanelView x0={SIZE + GAP} after dental={dental} wood={wood} line={line} arrowId={arrowId} />
        <line x1={mid - 5} y1={SIZE / 2} x2={mid + 5} y2={SIZE / 2} stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
        <path d={`M${mid + 1} ${SIZE / 2 - 4} L${mid + 6} ${SIZE / 2} L${mid + 1} ${SIZE / 2 + 4}`} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <figcaption style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-dim)' }}>
        {m(dental ? 'rulesDiagramCaptionDental' : 'rulesDiagramCaption')}
      </figcaption>
    </figure>
  );
}

/** Points for a win keeping `kept` pieces (or a draw) against a level: the same helper the game scores with. */
const winPoints = (level: DuelDifficulty, kept: number) => millScore({ outcome: 'win', difficulty: level, kept });
const drawPoints = (level: DuelDifficulty) => millScore({ outcome: 'draw', difficulty: level, kept: 5 });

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
      <li>{m('rulesMobileDots')}</li>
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
          <SlideDiagram />
        </>
      ),
    },
    { id: 'play', body: <p>{touch ? m('rulesPlayTouch') : m('rulesPlayKeys')}</p> },
    {
      id: 'rules',
      body: (
        <ul>
          <li>{m('rulesFirst')}</li>
          <li>{m('rulesPlace')}</li>
          <li>{m('rulesSlide')}</li>
          <li>{m('rulesFly')}</li>
          <li>{m('rulesMill')}</li>
          <li>{m('rulesEnd')}</li>
        </ul>
      ),
    },
    {
      id: 'scoring',
      body: (
        <>
          <p>{m('rulesScoreIntro')}</p>
          <ul>
            {LEVELS.map((level) => (
              <li key={level}>{m('rulesScoreLevel', { level: m(OPPONENT_KEY[level]), min: num(winPoints(level, 3)), max: num(winPoints(level, 9)), draw: num(drawPoints(level)) })}</li>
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

