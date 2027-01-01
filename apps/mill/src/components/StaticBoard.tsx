import { useDental } from '../arcade';
import { POINTS, type Line, type Side } from '../logic/board';
import { POINT_XY } from '../logic/layout';
import { PieceView } from './PieceView';
import styles from '../MillGame.module.css';

const at = (v: number) => v + 0.5;
const RINGS = [0, 1, 2].map((o) => ({ x: at(o), size: 6 - 2 * o }));
const CONNECTORS: [number, number][] = [1, 3, 5, 7].map((i) => [i, 16 + i]);

/** A read-only board for the landing-page demo: no buttons, no focus, hidden from assistive tech by its parent. */
export function StaticBoard({ board, millLine = null }: { board: (Side | null)[]; millLine?: Line | null }) {
  const [dental] = useDental();
  return (
    <div className={styles.board} data-dental={dental ? 'true' : 'false'}>
      <svg className={styles.lines} viewBox="0 0 7 7" aria-hidden="true">
        {RINGS.map((r) => (
          <rect key={r.x} x={r.x} y={r.x} width={r.size} height={r.size} />
        ))}
        {CONNECTORS.map(([a, b]) => (
          <line key={a} x1={at(POINT_XY[a][0])} y1={at(POINT_XY[a][1])} x2={at(POINT_XY[b][0])} y2={at(POINT_XY[b][1])} />
        ))}
        {millLine && (
          <g>
            <line className={styles.millCasing} x1={at(POINT_XY[millLine[0]][0])} y1={at(POINT_XY[millLine[0]][1])} x2={at(POINT_XY[millLine[2]][0])} y2={at(POINT_XY[millLine[2]][1])} />
            <line className={styles.millStroke} x1={at(POINT_XY[millLine[0]][0])} y1={at(POINT_XY[millLine[0]][1])} x2={at(POINT_XY[millLine[2]][0])} y2={at(POINT_XY[millLine[2]][1])} />
          </g>
        )}
      </svg>
      {Array.from({ length: POINTS }, (_, pt) => {
        const piece = board[pt] ?? null;
        const [x, y] = POINT_XY[pt];
        return (
          <div key={pt} className={`${styles.point} ${styles.staticPoint}`} style={{ left: `${(x / 7) * 100}%`, top: `${(y / 7) * 100}%` }} data-point={pt} data-piece={piece ?? undefined}>
            {piece && (
              <span className={styles.piece}>
                <PieceView side={piece} />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
