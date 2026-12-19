import type { HTMLAttributes } from 'react';
import type { Clue } from '../logic/clues';

/**
 * One line's clue numbers. A satisfied line is greyed and struck through (CSS on `data-done`) and its
 * label ends in "done", so the state never relies on colour alone.
 */
export function ClueLine({
  clue,
  done,
  label,
  numClassName,
  ...rest
}: { clue: Clue; done: boolean; label: string; numClassName: string } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div role="rowheader" aria-label={label} data-done={done ? 'true' : undefined} {...rest}>
      {clue.map((n, i) => (
        <span key={i} className={numClassName} aria-hidden="true">
          {n}
        </span>
      ))}
    </div>
  );
}
