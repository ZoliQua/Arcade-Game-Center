import { useMessages } from '../arcade';
import { COLOUR_KEY, MESSAGES, OPPONENT_KEY } from '../i18n';
import type { Side } from '../logic/board';
import { OPPONENTS, type Opponent } from '../logic/session';

const COLOURS: readonly Side[] = ['dark', 'light'];

export type SetupProps = {
  opponent: Opponent;
  human: Side;
  onChange: (opponent: Opponent, human: Side) => void;
};

/** Picks the opponent and, against the AI, the human's colour (dark moves first). */
export function Setup({ opponent, human, onChange }: SetupProps) {
  const t = useMessages(MESSAGES);
  return (
    <div className="reversi-setup" style={{ display: 'grid', gap: 8 }}>
      <div className="arc-segmented arc-segmented--full" role="group" aria-label={t('opponentGroup')}>
        {OPPONENTS.map((o) => (
          <button type="button" key={o} aria-pressed={o === opponent} onClick={() => o !== opponent && onChange(o, human)}>
            {t(OPPONENT_KEY[o])}
          </button>
        ))}
      </div>
      {opponent !== 'pvp' && (
        <div className="arc-segmented arc-segmented--full" role="group" aria-label={t('colourGroup')}>
          {COLOURS.map((c) => (
            <button type="button" key={c} aria-pressed={c === human} onClick={() => c !== human && onChange(opponent, c)}>
              {t(COLOUR_KEY[c])}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
