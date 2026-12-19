import { useId, type ReactNode } from 'react';
import { formatNumber, useDental, useIsTouch, useKitMessages, useLang, useMessages, type DuelDifficulty, type RulesSection } from './arcade';
import { PieceView } from './components/PieceView';
import { MESSAGES, VARIANT_KEY } from './i18n';
import { KING_MOVE_LIMIT, REPETITION_LIMIT } from './logic/draw';
import { damaScore, MAX_SCORE, startPieces } from './logic/scoring';
import type { Variant } from './logic/types';
import type { DamaMessageKey } from './i18n';

const LEVELS: readonly DuelDifficulty[] = ['easy', 'medium', 'hard'];
const LEVEL_KEY: Record<DuelDifficulty, DamaMessageKey> = { easy: 'opponentEasy', medium: 'opponentMedium', hard: 'opponentHard' };

/** One cell of the diagram's 5 × 5 patches (the board's dark squares have row + column odd). */
const S = 20;
const SIDE = 5;
const GAP = 14;
/** A piece fills this share of its square. */
const PIECE = 0.84;
const centre = (r: number, c: number) => ({ x: c * S + S / 2, y: r * S + S / 2 });

type Spot = readonly [number, number];
type Patch = {
  attacker: Spot;
  king: boolean;
  victim: Spot;
  landing: Spot;
};
/** Left: a man jumps backward (down the board). Right: a king flies the diagonal and jumps. */
const PATCHES: readonly Patch[] = [
  { attacker: [2, 1], king: false, victim: [3, 2], landing: [4, 3] },
  { attacker: [4, 1], king: true, victim: [2, 3], landing: [1, 4] },
];

function PatchView({ patch, x0, dental, arrowId }: { patch: Patch; x0: number; dental: boolean; arrowId: string }) {
  const light = dental ? '#e3f2f3' : '#ecd9b0';
  const dark = dental ? '#3d8a96' : '#7b5a3b';
  const from = centre(...patch.attacker);
  const to = centre(...patch.landing);
  const hit = centre(...patch.victim);
  const piece = (spot: Spot, side: 'white' | 'black', king: boolean, extra?: Record<string, string>) => {
    const c = centre(...spot);
    return (
      <svg
        key={`${spot[0]}-${spot[1]}`}
        x={c.x - S * 0.42}
        y={c.y - S * 0.42}
        width={S * PIECE}
        height={S * PIECE}
        viewBox="0 0 100 100"
        data-piece-box=""
        // The kit styles every svg in the dialog `height: auto`; pin the size so the piece stays on its square.
        style={{ width: S * PIECE, height: S * PIECE, maxWidth: 'none' }}
        {...extra}
      >
        <PieceView piece={{ side, king }} dental={dental} />
      </svg>
    );
  };
  return (
    <g transform={`translate(${x0} 0)`}>
      {Array.from({ length: SIDE * SIDE }, (_, i) => {
        const r = Math.floor(i / SIDE);
        const c = i % SIDE;
        return <rect key={i} x={c * S} y={r * S} width={S} height={S} fill={(r + c) % 2 === 1 ? dark : light} />;
      })}
      <rect x={0} y={0} width={SIDE * S} height={SIDE * S} fill="none" stroke={dark} strokeWidth={1.5} />
      {/* The route: a dashed line ending in an arrowhead (a shape, so it needs no colour to read). */}
      <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#ffd23f" strokeWidth={2.2} strokeDasharray="4 2.5" markerEnd={`url(#${arrowId})`} />
      {piece(patch.victim, 'black', false)}
      {piece(patch.attacker, 'white', patch.king, patch.king ? { 'data-diagram': 'king' } : undefined)}
      {/* The captured piece is crossed out. */}
      <g data-diagram="capture" stroke="#d9480f" strokeWidth={2.4} strokeLinecap="round">
        <line x1={hit.x - 5} y1={hit.y - 5} x2={hit.x + 5} y2={hit.y + 5} />
        <line x1={hit.x - 5} y1={hit.y + 5} x2={hit.x + 5} y2={hit.y - 5} />
      </g>
      {/* The landing square: a dashed ring. */}
      <circle cx={to.x} cy={to.y} r={S * 0.4} fill="none" stroke="#ffd23f" strokeWidth={1.6} strokeDasharray="2.4 2" />
    </g>
  );
}

export function CaptureDiagram() {
  const m = useMessages(MESSAGES);
  const [dental] = useDental();
  const arrowId = `dama-arrow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const width = SIDE * S * 2 + GAP;
  return (
    <figure style={{ margin: '8px 0' }}>
      <svg
        viewBox={`-2 -2 ${width + 4} ${SIDE * S + 4}`}
        role="img"
        aria-label={m(dental ? 'rulesDiagramLabelDental' : 'rulesDiagramLabel')}
        style={{ width: '100%', maxWidth: 300, margin: '0 auto', display: 'block' }}
      >
        <defs>
          <marker id={arrowId} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" fill="#ffd23f" stroke="#2b211b" strokeWidth="1" />
          </marker>
        </defs>
        {PATCHES.map((patch, i) => (
          <PatchView key={i} patch={patch} x0={i * (SIDE * S + GAP)} dental={dental} arrowId={arrowId} />
        ))}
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

  const points = (level: DuelDifficulty, variant: Variant, outcome: 'win' | 'draw', left: number) =>
    num(damaScore({ outcome, difficulty: level, variant, piecesLeft: left, startPieces: startPieces(variant) }));

  const mobile: ReactNode = (
    <ul>
      <li>{m('rulesMobileTap')}</li>
      <li>{m('rulesMobileDrag')}</li>
      <li>{m('rulesMobileBadge')}</li>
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
          <CaptureDiagram />
        </>
      ),
    },
    { id: 'play', body: <p>{touch ? m('rulesPlayTouch') : m('rulesPlayKeys')}</p> },
    {
      id: 'rules',
      body: (
        <ul>
          <li>{m('rulesHu8', { variant: m(VARIANT_KEY.hu8) })}</li>
          <li>{m('rulesIntl10', { variant: m(VARIANT_KEY.intl10) })}</li>
          <li>{m('rulesCapture')}</li>
          <li>{m('rulesDraws', { times: num(REPETITION_LIMIT), hu: num(KING_MOVE_LIMIT.hu8), intl: num(KING_MOVE_LIMIT.intl10) })}</li>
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
                  level: m(LEVEL_KEY[level]),
                  huMin: points(level, 'hu8', 'win', 1),
                  huMax: points(level, 'hu8', 'win', startPieces('hu8')),
                  intlMin: points(level, 'intl10', 'win', 1),
                  intlMax: points(level, 'intl10', 'win', startPieces('intl10')),
                  huDraw: points(level, 'hu8', 'draw', 0),
                  intlDraw: points(level, 'intl10', 'draw', 0),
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
