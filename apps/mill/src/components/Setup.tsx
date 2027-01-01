import { useMessages } from '../arcade';
import { MESSAGES, OPPONENT_KEY, SIDE_CHOICE_KEY } from '../i18n';
import type { Side } from '../logic/board';
import { OPPONENTS, type Opponent } from '../logic/session';

const SIDES: readonly Side[] = ['light', 'dark'];

export type SetupProps = {
  opponent: Opponent;
  human: Side;
  onChange: (opponent: Opponent, human: Side) => void;
  /** While a "Start over?" card waits, the setup is locked (so Enter on it goes to the card). */
  disabled?: boolean;
};

/** Picks the opponent and, against the AI, the human's side (light moves first). */
export function Setup({ opponent, human, onChange, disabled = false }: SetupProps) {
  const t = useMessages(MESSAGES);
  return (
    <div className="mill-setup" style={{ display: 'grid', gap: 8 }}>
      <div className="arc-segmented arc-segmented--full" role="group" aria-label={t('opponentGroup')}>
        {OPPONENTS.map((o) => (
          <button type="button" key={o} aria-pressed={o === opponent} disabled={disabled} onClick={() => o !== opponent && onChange(o, human)}>
            {t(OPPONENT_KEY[o])}
          </button>
        ))}
      </div>
      {opponent !== 'pvp' && (
        <div className="arc-segmented arc-segmented--full" role="group" aria-label={t('sideGroup')}>
          {SIDES.map((s) => (
            <button type="button" key={s} aria-pressed={s === human} disabled={disabled} onClick={() => s !== human && onChange(opponent, s)}>
              {t(SIDE_CHOICE_KEY[s])}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
