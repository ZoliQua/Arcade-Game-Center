import { useMessages } from '../arcade';
import { MARK_KEY, MARK_SYMBOL, MESSAGES } from '../i18n';
import { WORD_LENGTH } from '../logic/letters';
import { MAX_TRIES, roundStatus, type Round } from '../logic/play';
import styles from '../WordGuessGame.module.css';

export type GuessGridProps = {
  round: Round;
  /** Changes on every refused guess: the active row shakes (not with reduced motion). */
  shakeTick: number;
};

/** The 6 × 5 grid. A submitted tile shows its mark as a corner symbol as well as a fill/outline/dim. */
export function GuessGrid({ round, shakeTick }: GuessGridProps) {
  const t = useMessages(MESSAGES);
  const activeRow = roundStatus(round) === 'playing' ? round.guesses.length : -1;
  return (
    <div className={styles.grid} role="grid" aria-label={t('gridLabel')} data-testid="wordguess-grid">
      {Array.from({ length: MAX_TRIES }, (_, r) => {
        const submitted = r < round.guesses.length;
        const typing = r === activeRow;
        const units = submitted ? round.guesses[r]! : typing ? round.current : [];
        return (
          <div
            key={typing ? `active-${shakeTick}` : r}
            className={styles.row}
            role="row"
            data-row={r}
            data-active={typing || undefined}
            data-shake={typing && shakeTick > 0 ? 'true' : undefined}
          >
            {Array.from({ length: WORD_LENGTH }, (_, c) => {
              const unit = units[c];
              const mark = submitted ? round.marks[r]![c]! : undefined;
              let label: string;
              if (unit === undefined) label = t('tileEmpty', { r: r + 1, c: c + 1 });
              else if (mark) label = t('tileLabel', { r: r + 1, c: c + 1, unit: unit.toUpperCase(), mark: t(MARK_KEY[mark]) });
              else label = t('tileTyping', { r: r + 1, c: c + 1, unit: unit.toUpperCase() });
              return (
                <div
                  key={c}
                  className={styles.tile}
                  role="gridcell"
                  aria-label={label}
                  data-mark={mark}
                  data-filled={unit !== undefined || undefined}
                  data-len={unit?.length}
                >
                  {unit?.toUpperCase()}
                  {mark && (
                    <span className={styles.mark} aria-hidden="true">
                      {MARK_SYMBOL[mark]}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
