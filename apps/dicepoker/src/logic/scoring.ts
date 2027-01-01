import type { DuelDifficulty, RunOutcome } from '../arcade';
import { isVsAI, type Mode, type PlayState } from './play';
import type { Dice } from './dice';
import { ROWS, rowScore, sheetTotal, UPPER_BONUS, type Sheet } from './sheet';

/** The most one game can pay (the arcade's `max_score` for `dicepoker`). */
export const MAX_SCORE = 1000;

/** Added to the sheet total for beating the AI; a draw or a loss adds nothing. */
export const WIN_BONUS: Record<DuelDifficulty, number> = { easy: 100, medium: 200, hard: 300 };

const clamp = (n: number) => Math.min(MAX_SCORE, Math.max(0, Math.round(n)));

/** Solo: the sheet total. Against the AI: the human's total plus the level's bonus on a win. */
export function dicePokerScore(input: { mode: Mode; human: Sheet; ai: Sheet }): number {
  const total = sheetTotal(input.human);
  if (!isVsAI(input.mode)) return clamp(total);
  return clamp(total + (total > sheetTotal(input.ai) ? WIN_BONUS[input.mode] : 0));
}

/** Finish early ranks the human's current total, without any bonus. */
export const finishedScore = (human: Sheet): number => clamp(sheetTotal(human));

/** The run outcome from the human's side. */
export function outcomeOf(s: Pick<PlayState, 'mode' | 'sheets'>, finished: boolean): RunOutcome {
  if (finished) return 'finished';
  if (!isVsAI(s.mode)) return 'over';
  const h = sheetTotal(s.sheets.human);
  const a = sheetTotal(s.sheets.ai);
  return h > a ? 'win' : h < a ? 'loss' : 'draw';
}

const ALL_DICE: Dice[] = (() => {
  const out: Dice[] = [];
  for (let n = 0; n < 7776; n++) {
    const d = [0, 0, 0, 0, 0].map((_, i) => 1 + (Math.floor(n / 6 ** i) % 6));
    out.push(d as Dice);
  }
  return out;
})();

/** The most a single sheet can total: the best score of every row over all 7 776 rolls, plus the upper bonus. */
export function maxSheetTotal(): number {
  const best = (rows: typeof ROWS) => rows.reduce((a, r) => a + Math.max(...ALL_DICE.map((d) => rowScore(r, d))), 0);
  return best(ROWS) + UPPER_BONUS;
}

