import { useMemo, type ReactNode } from 'react';
import { formatNumber, useDental, useIsTouch, useKitMessages, useLang, useMessages, type RulesSection } from './arcade';
import type { Palette } from './components/render';
import { useCanvasPalette } from './hooks/useCanvasPalette';
import { MESSAGES } from './i18n';
import { AMMO_BONUS, BONUS_CITY_SCORE, CITY_BONUS, MAX_SCORE, SPLITTER_POINTS } from './logic/constants';
import { BLOB_R, BRISTLE_LEN, BRISTLES, HEAD, LEG_ANGLES, SKYLINE } from './logic/draw';
import { missilePoints, multiplier } from './logic/scoring';
import { waveSpec } from './logic/waves';
import styles from './rules.module.css';

/** Geometry of the diagram (its own 200 × 150 box, ground at y = 128). */
const GROUND = 128;
export const DIAGRAM = {
  /** Where the missile entered, and where its head is now. */
  trail: { x0: 14, y0: 8, x: 30, y: 76 },
  city: { x: 38 },
  burst: { x: 32, y: 79, r: 20 },
  site: { x: 168 },
  /** The interceptor now, and where it will burst. */
  interceptor: { x: 146, y: 76 },
  target: { x: 122, y: 42 },
} as const;
const DOME = 13;

const TOOTH = (x: number): string =>
  `M${x - 10} ${GROUND} L${x - 11} ${GROUND - 9} Q${x - 11} ${GROUND - 19} ${x - 5} ${GROUND - 19} Q${x} ${GROUND - 19} ${x} ${GROUND - 15} ` +
  `Q${x} ${GROUND - 19} ${x + 5} ${GROUND - 19} Q${x + 11} ${GROUND - 19} ${x + 11} ${GROUND - 9} L${x + 10} ${GROUND} L${x + 4} ${GROUND} ` +
  `Q${x} ${GROUND - 8} ${x - 4} ${GROUND} Z`;

function skylinePath(x: number): string {
  const pts = SKYLINE.map(([dx, h]) => `L${x + dx} ${GROUND - h}`).join(' ');
  return `M${x + SKYLINE[0][0]} ${GROUND} ${pts} L${x + SKYLINE[SKYLINE.length - 1][0]} ${GROUND} Z`;
}

function Cross({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g data-part="target" stroke={color} strokeWidth={1} fill="none">
      <circle cx={x} cy={y} r={r} />
      <path d={`M${x - r - 3} ${y} H${x - r + 2} M${x + r - 2} ${y} H${x + r + 3} M${x} ${y - r - 3} V${y - r + 2} M${x} ${y + r - 2} V${y + r + 3}`} />
    </g>
  );
}

function Diagram({ p, dental }: { p: Palette; dental: boolean }) {
  const t = useMessages(MESSAGES);
  const [lang] = useLang();
  const points = missilePoints(1, false);
  const d = DIAGRAM;
  const label = t(dental ? 'rulesDiagramLabelDental' : 'rulesDiagramLabel', { n: formatNumber(points, lang) });
  return (
    <figure style={{ margin: '8px 0' }}>
      <svg viewBox="0 0 200 150" role="img" aria-label={label} className={styles.diagram} data-dental={dental ? 'on' : 'off'}>
        <rect width={200} height={150} fill={p.bg} />
        <rect y={GROUND} width={200} height={22} fill={p.ground} />
        <line x1={0} x2={200} y1={GROUND} y2={GROUND} stroke={p.dim} strokeWidth={1} />

        {/* The city (a tooth in dental mode) and the launch site. */}
        {dental ? (
          <path data-part="city" d={TOOTH(d.city.x)} fill={p.city} stroke={p.edge} strokeWidth={1.5} strokeLinejoin="round" />
        ) : (
          <path data-part="city" d={skylinePath(d.city.x)} fill={p.city} stroke={p.edge} strokeWidth={1.5} strokeLinejoin="round" />
        )}
        <path data-part="site" d={`M${d.site.x - DOME} ${GROUND} A${DOME} ${DOME} 0 0 1 ${d.site.x + DOME} ${GROUND} Z`} fill={p.site} stroke={p.edge} strokeWidth={1.5} />

        {/* The missile: a solid trail and a head (diamond, or a bacterium with legs). */}
        <line data-part="missile-trail" x1={d.trail.x0} y1={d.trail.y0} x2={d.trail.x} y2={d.trail.y} stroke={p.missile} strokeWidth={1} />
        {dental ? (
          <g data-part="missile-head" data-shape="bacterium">
            <circle cx={d.trail.x} cy={d.trail.y} r={BLOB_R} fill={p.missile} />
            {LEG_ANGLES.map((deg) => {
              const a = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  data-leg=""
                  x1={d.trail.x + Math.cos(a) * BLOB_R}
                  y1={d.trail.y + Math.sin(a) * BLOB_R}
                  x2={d.trail.x + Math.cos(a) * (BLOB_R + 3)}
                  y2={d.trail.y + Math.sin(a) * (BLOB_R + 3)}
                  stroke={p.missile}
                  strokeWidth={1}
                />
              );
            })}
          </g>
        ) : (
          <path
            data-part="missile-head"
            data-shape="diamond"
            d={`M${d.trail.x} ${d.trail.y - HEAD} L${d.trail.x + HEAD} ${d.trail.y} L${d.trail.x} ${d.trail.y + HEAD} L${d.trail.x - HEAD} ${d.trail.y} Z`}
            fill={p.missile}
          />
        )}

        {/* The interceptor: a dashed trail from its site and a cross-hair where it will burst. */}
        <line
          data-part="interceptor-trail"
          x1={d.site.x}
          y1={GROUND - DOME}
          x2={d.interceptor.x}
          y2={d.interceptor.y}
          stroke={p.interceptor}
          strokeWidth={1.2}
          strokeDasharray="3 3"
        />
        <Cross x={d.target.x} y={d.target.y} r={4} color={p.interceptor} />

        {/* The burst that has just caught the missile: an outlined ring (with bristles in dental mode). */}
        <circle data-part="burst" data-shape={dental ? 'bristle-ring' : 'ring'} cx={d.burst.x} cy={d.burst.y} r={d.burst.r} fill="none" stroke={p.burst} strokeWidth={2} />
        {dental &&
          Array.from({ length: BRISTLES }, (_, i) => {
            const a = (i / BRISTLES) * Math.PI * 2;
            return (
              <line
                key={i}
                data-bristle=""
                x1={d.burst.x + Math.cos(a) * d.burst.r}
                y1={d.burst.y + Math.sin(a) * d.burst.r}
                x2={d.burst.x + Math.cos(a) * (d.burst.r + BRISTLE_LEN)}
                y2={d.burst.y + Math.sin(a) * (d.burst.r + BRISTLE_LEN)}
                stroke={p.burst}
                strokeWidth={1.2}
              />
            );
          })}

        <text data-part="points" data-score={points} x={d.burst.x} y={d.burst.y - d.burst.r - BRISTLE_LEN - 3} textAnchor="middle" fill={p.text} className={styles.points}>
          +{formatNumber(points, lang)}
        </text>
        <text x={d.trail.x0 + 10} y={d.trail.y0 + 8} fill={p.text} className={styles.label}>
          {t(dental ? 'diagMissileDental' : 'diagMissile')}
        </text>
        <text x={d.burst.x + d.burst.r + 6} y={d.burst.y + d.burst.r - 2} fill={p.text} className={styles.label}>
          {t(dental ? 'diagBurstDental' : 'diagBurst')}
        </text>
        <text x={d.target.x + 8} y={d.target.y - 8} fill={p.text} className={styles.label}>
          {t(dental ? 'diagInterceptorDental' : 'diagInterceptor')}
        </text>
      </svg>
      <figcaption className={styles.caption}>{t(dental ? 'rulesDiagramCaptionDental' : 'rulesDiagramCaption')}</figcaption>
    </figure>
  );
}

/** The diagram on its own: a missile with its trail, an interceptor with its dashed trail and target, a burst catching the missile. */
export function RulesDiagram() {
  const [dental] = useDental();
  const palette = useCanvasPalette(dental);
  return <Diagram p={palette} dental={dental} />;
}

// eslint-disable-next-line react-refresh/only-export-components -- the diagram and its hook belong together
export function useRulesSections(): RulesSection[] {
  const t = useMessages(MESSAGES);
  const k = useKitMessages();
  const [lang] = useLang();
  const touch = useIsTouch();
  const num = (n: number) => formatNumber(n, lang);
  const ios = typeof navigator !== 'undefined' && /iP(hone|od)/.test(navigator.userAgent);
  const first = useMemo(() => waveSpec(1), []);
  const second = useMemo(() => waveSpec(2), []);
  const last = useMemo(() => waveSpec(1000), []);

  const mobile: ReactNode = (
    <ul>
      <li>{t('rulesMobileTap')}</li>
      <li>{t('rulesMobileLift', { n: num(12) })}</li>
      <li>{t('rulesMobileFs')}</li>
      {ios && <li>{k('iosHomeScreenTip')}</li>}
    </ul>
  );

  const sections: RulesSection[] = [
    {
      id: 'goal',
      body: (
        <>
          <p>{t('rulesGoal')}</p>
          <RulesDiagram />
        </>
      ),
    },
    { id: 'play', body: <p>{touch ? t('rulesPlayTouch') : t('rulesPlayKeys')}</p> },
    {
      id: 'rules',
      body: <p>{t('rulesWave', { first: num(first.count), more: num(second.count - first.count), max: num(last.count), ammo: num(first.ammo) })}</p>,
    },
    {
      id: 'scoring',
      body: (
        <ul>
          <li>{t('rulesScoreKill', { n: num(missilePoints(1, false)), m: num(SPLITTER_POINTS) })}</li>
          <li>{t('rulesScoreMult', { max: num(multiplier(1000)) })}</li>
          <li>{t('rulesScoreWave', { city: num(CITY_BONUS), ammo: num(AMMO_BONUS) })}</li>
          <li>{t('rulesScoreCity', { n: num(BONUS_CITY_SCORE) })}</li>
          <li>{t('rulesScoreCap', { cap: num(MAX_SCORE) })}</li>
        </ul>
      ),
    },
    { id: 'dental', body: <p>{t('rulesDentalText')}</p> },
  ];
  if (touch) sections.push({ id: 'mobile', body: mobile });
  return sections;
}
