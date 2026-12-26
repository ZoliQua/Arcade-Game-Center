import type { ReactNode } from 'react';
import { Molar, Tooth, useDental } from '../arcade';
import styles from '../WordGuessGame.module.css';

/** Teeth along the top edge of the frame: front teeth with a molar between, a row of five like the grid's columns. */
const TEETH = [Tooth, Molar, Tooth, Molar, Tooth] as const;

/**
 * The frame around the guess grid. Classic skin: plain. Dental skin: a clinic-blue frame with a row of teeth on top
 * and on the bottom (decoration only: the marks keep their own symbols). Presentation only; it never changes a round.
 */
export function ToothFrame({ children }: { children: ReactNode }) {
  const [dental] = useDental();
  const row = (place: 'top' | 'bottom') => (
    <div className={styles.teeth} data-place={place} data-testid={`wordguess-teeth-${place}`} aria-hidden="true">
      {TEETH.map((Icon, i) => (
        <Icon key={i} size="100%" />
      ))}
    </div>
  );
  return (
    <div className={styles.frame} data-dental={dental ? 'true' : 'false'} data-testid="wordguess-grid-frame">
      {dental && row('top')}
      {children}
      {dental && row('bottom')}
    </div>
  );
}
