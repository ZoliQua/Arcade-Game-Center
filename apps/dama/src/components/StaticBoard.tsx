import type { CSSProperties } from 'react';
import { useDental } from '../arcade';
import { fromRC } from '../logic/board';
import type { Board } from '../logic/types';
import { PieceView } from './PieceView';
import styles from '../DamaGame.module.css';

/** A non-interactive board (no buttons, no focus) for the landing-page demo. */
export function StaticBoard({ board }: { board: Board }) {
  const [dental] = useDental();
  const size = board.size;
  const cells = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const sq = fromRC(size, r, c);
      if (sq === null) {
        cells.push(<div key={`${r}-${c}`} className={styles.light} />);
        continue;
      }
      const piece = board.squares[sq] ?? null;
      cells.push(
        <div key={`${r}-${c}`} className={styles.dark} data-sq={sq} data-piece={piece ? `${piece.side}${piece.king ? '-king' : ''}` : undefined}>
          {piece && (
            <span className={styles.piece}>
              <PieceView piece={piece} />
            </span>
          )}
        </div>,
      );
    }
  }
  return (
    <div
      className={`${styles.board} ${styles.demoBoard}`}
      data-dental={dental ? 'true' : 'false'}
      data-size={size}
      style={{ '--dama-n': size, minWidth: 0 } as CSSProperties}
    >
      {cells}
    </div>
  );
}
