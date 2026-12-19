import type { Picture } from '../pictures/types';
import styles from '../NonogramGame.module.css';

/** The finished picture as a small image, with the picture's name for screen readers. */
export function Reveal({ picture, label }: { picture: Picture; label: string }) {
  return (
    <div className={styles.reveal} role="img" aria-label={label} style={{ '--n': picture.size } as React.CSSProperties}>
      {picture.rows.flatMap((row, r) => [...row].map((ch, c) => <i key={`${r}-${c}`} data-on={ch === '#' ? 'true' : undefined} />))}
    </div>
  );
}
