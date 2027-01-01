import { useEffect, useRef } from 'react';
import { formatNumber, useLang, useMessages } from '../arcade';
import { MESSAGES, ROW_KEY } from '../i18n';
import type { Dice } from '../logic/dice';
import {
  ROWS,
  rowScore,
  sheetTotal,
  UPPER_BONUS_AT,
  UPPER_ROWS,
  upperBonus,
  upperTotal,
  type RowId,
  type Sheet,
} from '../logic/sheet';
import styles from '../DicePokerGame.module.css';

export type ScoreSheetProps = {
  human: Sheet;
  /** The AI's sheet against the AI; null in solo (one column). */
  ai: Sheet | null;
  /** The human's current dice: empty rows preview what they would score. Null hides the preview. */
  dice: Dice | null;
  /** Whether the human may write a row now (else the rows only preview). */
  pickable: boolean;
  onPick: (row: RowId) => void;
  /** The keyboard cursor row; focused whenever `focusTick` changes. */
  focusRow: RowId | null;
  focusTick: number;
  /** The row the AI wrote last, marked in its column. */
  lastAi: RowId | null;
};

const LOWER_ROWS = ROWS.slice(UPPER_ROWS.length);

/** The 13-row sheet: upper rows, the upper bonus, lower rows and the total; one column per player. */
export function ScoreSheet({ human, ai, dice, pickable, onPick, focusRow, focusTick, lastAi }: ScoreSheetProps) {
  const t = useMessages(MESSAGES);
  const [lang] = useLang();
  const num = (n: number) => formatNumber(n, lang);
  const ref = useRef<HTMLTableElement>(null);

  useEffect(() => {
    if (focusTick === 0 || !focusRow) return;
    ref.current?.querySelector<HTMLButtonElement>(`[data-pick="${focusRow}"]`)?.focus();
  }, [focusTick, focusRow]);

  const filled = (v: number, last = false) => (
    <span className={styles.filled} data-filled="true" data-last={last || undefined}>
      {num(v)}
      <span aria-hidden="true"> ✓</span>
      <span className={styles.sr}> {t('filledMark')}</span>
    </span>
  );

  const humanCell = (row: RowId) => {
    const v = human[row];
    if (v !== undefined) return filled(v);
    if (!dice) return null;
    const score = rowScore(row, dice);
    // The button stays while a card is up (so a focused row keeps its focus); it only answers when pickable.
    return (
      <button
        type="button"
        className={styles.pick}
        aria-disabled={!pickable || undefined}
        data-pick={row}
        data-zero={score === 0 || undefined}
        data-cursor={row === focusRow || undefined}
        aria-label={t('pickLabel', { row: t(ROW_KEY[row]), score: num(score) })}
        onClick={() => onPick(row)}
      >
        +{num(score)}
      </button>
    );
  };

  const rowLine = (row: RowId) => (
    <tr key={row} data-row={row}>
      <th scope="row">{t(ROW_KEY[row])}</th>
      <td data-col="human">{humanCell(row)}</td>
      {ai && <td data-col="ai">{ai[row] !== undefined ? filled(ai[row]!, row === lastAi) : null}</td>}
    </tr>
  );

  const bonusCell = (sheet: Sheet) => {
    const b = upperBonus(sheet);
    if (b > 0) return filled(b);
    if (UPPER_ROWS.every((r) => sheet[r] !== undefined)) return filled(0);
    return (
      <span className={styles.progress} aria-label={t('bonusLabel', { total: num(upperTotal(sheet)) })}>
        {num(upperTotal(sheet))}/{num(UPPER_BONUS_AT)}
      </span>
    );
  };

  return (
    <table ref={ref} className={styles.sheet} aria-label={t('sheetLabel')} data-testid="score-sheet">
      <thead>
        <tr>
          <th scope="col">
            <span className={styles.sr}>{t('colRow')}</span>
          </th>
          <th scope="col">{t('colYou')}</th>
          {ai && <th scope="col">{t('colAi')}</th>}
        </tr>
      </thead>
      <tbody>
        {UPPER_ROWS.map(rowLine)}
        <tr data-row="bonus" className={styles.bonusRow}>
          <th scope="row">{t('rowBonus')}</th>
          <td data-col="human">{bonusCell(human)}</td>
          {ai && <td data-col="ai">{bonusCell(ai)}</td>}
        </tr>
        {LOWER_ROWS.map(rowLine)}
        <tr data-row="total" className={styles.totalRow}>
          <th scope="row">{t('rowTotal')}</th>
          <td data-col="human" data-testid="total-human">{num(sheetTotal(human))}</td>
          {ai && (
            <td data-col="ai" data-testid="total-ai">
              {num(sheetTotal(ai))}
            </td>
          )}
        </tr>
      </tbody>
    </table>
  );
}

export default ScoreSheet;
