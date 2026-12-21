import { useMessages } from '../arcade';
import { MESSAGES } from '../i18n';
import styles from '../SudokuGame.module.css';

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export type NumberPadProps = {
  /** How many of each digit are in their right place (index = digit); nine means the digit is used up. */
  counts: readonly number[];
  disabled: boolean;
  noteMode: boolean;
  onDigit: (digit: number) => void;
  onErase: () => void;
  /** The notes toggle; N does the same from the keyboard. */
  onToggleNotes?: () => void;
};

/** Digits 1–9 (a used-up digit is disabled, except for notes), Erase and the notes toggle (on every device; its state shows as On / Off text, not only colour). */
export function NumberPad({ counts, disabled, noteMode, onDigit, onErase, onToggleNotes }: NumberPadProps) {
  const t = useMessages(MESSAGES);
  return (
    <div className={styles.pad} role="group" aria-label={t('padLabel')} data-notes={noteMode}>
      {DIGITS.map((d) => (
        <button
          type="button"
          key={d}
          data-digit={d}
          className={`arc-btn ${styles.padBtn}`}
          aria-label={t('padDigit', { d })}
          disabled={disabled || (!noteMode && counts[d] >= 9)}
          onClick={() => onDigit(d)}
        >
          <span aria-hidden="true">{d}</span>
        </button>
      ))}
      <button type="button" className={`arc-btn ${styles.padBtn} ${styles.padWide}`} disabled={disabled} onClick={onErase}>
        <span aria-hidden="true">⌫ </span>
        {t('padErase')}
      </button>
      {onToggleNotes && (
        <button
          type="button"
          className={`arc-btn ${styles.padBtn} ${styles.padWide}`}
          aria-pressed={noteMode}
          aria-keyshortcuts="N"
          data-active={noteMode ? 'true' : undefined}
          disabled={disabled}
          onClick={onToggleNotes}
        >
          <span aria-hidden="true">{noteMode ? '✎✓ ' : '✎ '}</span>
          {t('padNotes')}
          <span className={styles.padState} aria-hidden="true" data-testid="notes-state">
            {t(noteMode ? 'padNotesOn' : 'padNotesOff')}
          </span>
        </button>
      )}
    </div>
  );
}
