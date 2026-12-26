import { useDental } from '../arcade';
import type { Board } from '../logic/board';
import { DiscView } from './DiscView';
import styles from '../ReversiGame.module.css';

/** A read-only board for the landing-page demo: no buttons, no focus, hidden from assistive tech by its parent. */
export function StaticBoard({ board }: { board: Board }) {
  const [dental] = useDental();
  return (
    <div className={`${styles.board} ${styles.demoBoard}`} data-dental={dental ? 'true' : 'false'}>
      {board.map((disc, sq) => (
        <div key={sq} className={styles.cell} data-sq={sq} data-disc={disc ?? undefined}>
          {disc && (
            <span className={styles.disc}>
              <DiscView side={disc} />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
