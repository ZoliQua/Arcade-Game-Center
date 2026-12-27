import type { ReactNode } from 'react';
import { formatNumber, useDental, useIsTouch, useKitMessages, useLang, useMessages, type RulesSection } from './arcade';
import { TileView } from './components/TileView';
import { MESSAGES } from './i18n';
import type { Slot } from './logic/board';
import { slotIsFree } from './logic/board';
import { BEST_POSSIBLE, CLEAR_POINTS_PER_TILE, COSTS, PAIR_POINTS, PERFECT_POINTS_PER_TILE, TIME_POINTS_PER_TILE } from './logic/scoring';
import type { Face } from './logic/tiles';

/** The diagram's units: one half-tile is `U` wide; a tile is two units wide and 1.3 times as tall. */
const U = 11;
const TILE_W = 2 * U;
const TILE_H = TILE_W * 1.3;
const LAYER = 0.36 * U;

type Piece = { slot: Slot; face: Face };
/** A row of three tiles with a fourth on the right-hand one: the left tile and the top tile are free. */
const PIECES: readonly Piece[] = [
  { slot: { x: 0, y: 0, z: 0 }, face: { kind: 'suit', suit: 'circles', rank: 1 } },
  { slot: { x: 2, y: 0, z: 0 }, face: { kind: 'suit', suit: 'bars', rank: 2 } },
  { slot: { x: 4, y: 0, z: 0 }, face: { kind: 'suit', suit: 'stars', rank: 3 } },
  { slot: { x: 4, y: 0, z: 1 }, face: { kind: 'suit', suit: 'circles', rank: 1 } },
];

const INK = '#14110e';
const GOLD = '#ffd23f';
const SLOTS = PIECES.map((p) => p.slot);

/** A round badge with a tick (free) or a cross (blocked): a shape, so it never depends on colour. */
function Mark({ free, cx, cy }: { free: boolean; cx: number; cy: number }) {
  return (
    <g data-mark={free ? 'free' : 'blocked'} transform={`translate(${cx} ${cy})`}>
      <circle r={5.2} fill="#fff" stroke={INK} strokeWidth={1.4} />
      {free ? (
        <path d="M-2.8 0.2 L-0.9 2.4 L3 -2.4" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M-2.6 -2.6 L2.6 2.6 M2.6 -2.6 L-2.6 2.6" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      )}
    </g>
  );
}

export function FreeDiagram() {
  const m = useMessages(MESSAGES);
  const [dental] = useDental();
  const [lang] = useLang();
  const top = -LAYER - 16;
  const width = 6 * U + 6;
  const height = TILE_H + 36 - top - 16;
  return (
    <figure style={{ margin: '8px 0' }}>
      <svg
        viewBox={`-3 ${top} ${width} ${height}`}
        role="img"
        aria-label={m(dental ? 'rulesDiagramLabelDental' : 'rulesDiagramLabel')}
        style={{ width: '100%', maxWidth: 280, margin: '0 auto', display: 'block' }}
      >
        {PIECES.map((p) => {
          const free = slotIsFree(SLOTS, p.slot);
          const x = p.slot.x * U - p.slot.z * LAYER;
          const y = p.slot.y * U - p.slot.z * LAYER;
          return (
            <g key={`${p.slot.x}-${p.slot.z}`} data-diagram-tile="" data-slot={`${p.slot.x},${p.slot.y},${p.slot.z}`} data-state={free ? 'free' : 'blocked'}>
              <rect x={x + 2.4} y={y + 3} width={TILE_W} height={TILE_H} rx={3} fill="#8f7a4c" stroke="#4a3d22" strokeWidth={0.8} />
              <rect x={x} y={y} width={TILE_W} height={TILE_H} rx={3} fill={p.slot.z ? '#fbf6e6' : '#efe7cc'} stroke="#7f6c46" strokeWidth={0.8} />
              <svg x={x} y={y} width={TILE_W} height={TILE_H} viewBox="0 0 30 39" overflow="hidden">
                <TileView face={p.face} lang={lang} dental={dental} />
              </svg>
              {/* Free: a solid black ring inside a gold one; blocked: a dashed ring. */}
              {free ? (
                <>
                  <rect x={x - 1.6} y={y - 1.6} width={TILE_W + 3.2} height={TILE_H + 3.2} rx={4} fill="none" stroke={GOLD} strokeWidth={2.4} />
                  <rect x={x - 0.4} y={y - 0.4} width={TILE_W + 0.8} height={TILE_H + 0.8} rx={3.4} fill="none" stroke={INK} strokeWidth={1.2} />
                </>
              ) : (
                <rect x={x} y={y} width={TILE_W} height={TILE_H} rx={3} fill="rgba(60,50,30,0.18)" stroke={INK} strokeWidth={1.1} strokeDasharray="3 2" />
              )}
              <Mark free={free} cx={x + TILE_W / 2} cy={p.slot.z ? y - 9 : y + TILE_H + 11} />
            </g>
          );
        })}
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
          <FreeDiagram />
        </>
      ),
    },
    { id: 'play', body: <p>{touch ? m('rulesPlayTouch') : m('rulesPlayKeys')}</p> },
    {
      id: 'rules',
      body: (
        <ul>
          <li>{m('rulesFree')}</li>
          <li>{m('rulesMatch')}</li>
          <li>{m('rulesBonus')}</li>
          <li>{m('rulesStuck')}</li>
        </ul>
      ),
    },
    {
      id: 'scoring',
      body: (
        <>
          <p>{m('rulesScoreIntro', { pair: num(PAIR_POINTS) })}</p>
          <p>{m('rulesScoreClear', { clear: num(CLEAR_POINTS_PER_TILE), speed: num(TIME_POINTS_PER_TILE) })}</p>
          <p>{m('rulesScoreCosts', { hint: num(COSTS.hint), shuffle: num(COSTS.shuffle) })}</p>
          <p>{m('rulesScoreCap', { per: num(PERFECT_POINTS_PER_TILE), max: num(BEST_POSSIBLE) })}</p>
        </>
      ),
    },
    { id: 'dental', body: <p>{m('rulesDentalText')}</p> },
    { id: 'mobile', body: mobile },
  ];
}
