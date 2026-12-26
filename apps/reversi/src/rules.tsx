import { useId, type ReactNode } from 'react';
import { formatNumber, useDental, useIsTouch, useKitMessages, useLang, useMessages, type DuelDifficulty, type RulesSection } from './arcade';
import { DiscView } from './components/DiscView';
import { MESSAGES, OPPONENT_KEY } from './i18n';
import type { Side } from './logic/board';
import { MAX_SCORE, reversiScore } from './logic/scoring';

const LEVELS: readonly DuelDifficulty[] = ['easy', 'medium', 'hard'];

/** Squares of the diagram's 5 × 5 patches. */
const S = 20;
const SIDE = 5;
const GAP = 18;
/** A disc fills this share of its square. */
const DISC = 0.84;
const centre = (r: number, c: number) => ({ x: c * S + S / 2, y: r * S + S / 2 });

type Spot = readonly [number, number];
/** The move: dark plays the first square; the row (1,1)–(1,2) and the diagonal (2,1)–(3,2) flip. */
const PLACED: Spot = [1, 0];
const ANCHORS: readonly Spot[] = [
  [1, 3],
  [4, 3],
];
const FLIPPED: readonly Spot[] = [
  [1, 1],
  [1, 2],
  [2, 1],
  [3, 2],
];

function Disc({ spot, side, dental, extra }: { spot: Spot; side: Side; dental: boolean; extra?: Record<string, string> }) {
  const c = centre(...spot);
  const size = S * DISC;
  return (
    <svg
      x={c.x - size / 2}
      y={c.y - size / 2}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      data-disc-box=""
      style={{ height: `${size}px`, maxWidth: 'none' }}
      {...extra}
    >
      <DiscView side={side} dental={dental} style={{ width: '100%', height: '100%' }} />
    </svg>
  );
}

function PatchView({ x0, after, dental, felt, line }: { x0: number; after: boolean; dental: boolean; felt: string; line: string }) {
  const placed = centre(...PLACED);
  const flipSide: Side = after ? 'dark' : 'light';
  return (
    <g transform={`translate(${x0} 0)`} data-diagram={after ? 'after' : 'before'}>
      <rect x={0} y={0} width={SIDE * S} height={SIDE * S} fill={felt} stroke={line} strokeWidth={1.5} />
      {Array.from({ length: SIDE + 1 }, (_, i) => (
        <g key={i} stroke={line} strokeWidth={0.6}>
          <line x1={i * S} y1={0} x2={i * S} y2={SIDE * S} />
          <line x1={0} y1={i * S} x2={SIDE * S} y2={i * S} />
        </g>
      ))}
      {ANCHORS.map((a) => (
        <Disc key={a.join()} spot={a} side="dark" dental={dental} />
      ))}
      {FLIPPED.map((f) => (
        <Disc key={f.join()} spot={f} side={flipSide} dental={dental} extra={after ? { 'data-diagram': 'flipped' } : undefined} />
      ))}
      {after ? (
        <>
          <Disc spot={PLACED} side="dark" dental={dental} extra={{ 'data-diagram': 'placed' }} />
          {/* Flipped discs wear a gold ring: a shape that needs no colour to read. */}
          {FLIPPED.map((f) => {
            const c = centre(...f);
            return <circle key={f.join()} cx={c.x} cy={c.y} r={S * 0.46} fill="none" stroke="#ffd23f" strokeWidth={1.4} />;
          })}
        </>
      ) : (
        // Before the move the square to play is a dashed ring with a dot.
        <g data-diagram="target">
          <circle cx={placed.x} cy={placed.y} r={S * 0.4} fill="none" stroke="#ffd23f" strokeWidth={1.6} strokeDasharray="2.4 2" />
          <circle cx={placed.x} cy={placed.y} r={S * 0.12} fill="#ffd23f" stroke="#1b1410" strokeWidth={1} />
        </g>
      )}
    </g>
  );
}

export function FlipDiagram() {
  const m = useMessages(MESSAGES);
  const [dental] = useDental();
  const arrowId = `reversi-arrow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const width = SIDE * S * 2 + GAP;
  const felt = dental ? '#3d8a96' : '#2f7d5b';
  const line = dental ? '#2a6470' : '#1d5a40';
  const mid = SIDE * S + GAP / 2;
  return (
    <figure style={{ margin: '8px 0' }}>
      <svg
        viewBox={`-2 -2 ${width + 4} ${SIDE * S + 4}`}
        role="img"
        aria-label={m(dental ? 'rulesDiagramLabelDental' : 'rulesDiagramLabel')}
        style={{ width: '100%', maxWidth: 300, margin: '0 auto', display: 'block' }}
      >
        <defs>
          <marker id={arrowId} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill="currentColor" />
          </marker>
        </defs>
        <PatchView x0={0} after={false} dental={dental} felt={felt} line={line} />
        <PatchView x0={SIDE * S + GAP} after dental={dental} felt={felt} line={line} />
        <line x1={mid - 5} y1={SIDE * S * 0.5} x2={mid + 5} y2={SIDE * S * 0.5} stroke="currentColor" strokeWidth={1.6} markerEnd={`url(#${arrowId})`} />
      </svg>
      <figcaption style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-dim)' }}>
        {m(dental ? 'rulesDiagramCaptionDental' : 'rulesDiagramCaption')}
      </figcaption>
    </figure>
  );
}

/** Points for a win by `lead` discs (or a draw) against a level: the same helper the game scores with. */
const winPoints = (level: DuelDifficulty, mine: number, theirs: number) => reversiScore({ outcome: 'win', difficulty: level, mine, theirs });
const drawPoints = (level: DuelDifficulty) => reversiScore({ outcome: 'draw', difficulty: level, mine: 32, theirs: 32 });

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
          <FlipDiagram />
        </>
      ),
    },
    { id: 'play', body: <p>{touch ? m('rulesPlayTouch') : m('rulesPlayKeys')}</p> },
    {
      id: 'rules',
      body: (
        <ul>
          <li>{m('rulesFirst')}</li>
          <li>{m('rulesFlip')}</li>
          <li>{m('rulesPass')}</li>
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
              <li key={level}>
                {m('rulesScoreLevel', {
                  level: m(OPPONENT_KEY[level]),
                  min: num(winPoints(level, 33, 32)),
                  max: num(winPoints(level, 64, 0)),
                  draw: num(drawPoints(level)),
                })}
              </li>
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
