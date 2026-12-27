import { useMessages } from '../arcade';
import { DIFFICULTY_KEY, MESSAGES } from '../i18n';
import { DIFFICULTIES, type Difficulty } from '../logic/grid';

export type SetupProps = {
  difficulty: Difficulty;
  mistakeCheck: boolean;
  onDifficulty: (difficulty: Difficulty) => void;
  onMistakeCheck: (on: boolean) => void;
  /** While a "New puzzle?" card waits, the setup is locked (so Enter on it goes to the card). */
  disabled?: boolean;
};

/** Picks the difficulty (a new puzzle) and switches the mistake check (a scoring rule). */
export function Setup({ difficulty, mistakeCheck, onDifficulty, onMistakeCheck, disabled = false }: SetupProps) {
  const t = useMessages(MESSAGES);
  return (
    <div className="sudoku-setup" style={{ display: 'grid', gap: 8 }}>
      <div className="arc-segmented arc-segmented--full" role="group" aria-label={t('difficultyGroup')}>
        {DIFFICULTIES.map((d) => (
          <button type="button" key={d} aria-pressed={d === difficulty} disabled={disabled} onClick={() => d !== difficulty && onDifficulty(d)}>
            {t(DIFFICULTY_KEY[d])}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="arc-btn"
        aria-pressed={mistakeCheck}
        disabled={disabled}
        onClick={() => onMistakeCheck(!mistakeCheck)}
      >
        <span aria-hidden="true">{mistakeCheck ? '☑' : '☐'} </span>
        {t('checkMistakes')}
      </button>
    </div>
  );
}
