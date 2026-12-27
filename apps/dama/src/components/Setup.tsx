import { useMessages } from '../arcade';
import { MESSAGES, OPPONENT_KEY, VARIANT_KEY } from '../i18n';
import type { Opponent } from '../logic/session';
import type { Variant } from '../logic/types';

const VARIANTS: readonly Variant[] = ['hu8', 'intl10'];
const OPPONENTS: readonly Opponent[] = ['pvp', 'easy', 'medium', 'hard'];

export type SetupProps = {
  variant: Variant;
  opponent: Opponent;
  onChange: (variant: Variant, opponent: Opponent) => void;
  /** While a "Start over?" card waits, the setup is locked (so Enter on it goes to the card). */
  disabled?: boolean;
};

/** Picks the rule set (8×8 Hungarian / 10×10 International) and the opponent. */
export function Setup({ variant, opponent, onChange, disabled = false }: SetupProps) {
  const t = useMessages(MESSAGES);
  return (
    <div className="dama-setup">
      <div className="arc-segmented arc-segmented--full" role="group" aria-label={t('variantGroup')}>
        {VARIANTS.map((v) => (
          <button type="button" key={v} aria-pressed={v === variant} disabled={disabled} onClick={() => v !== variant && onChange(v, opponent)}>
            {t(VARIANT_KEY[v])}
          </button>
        ))}
      </div>
      <div className="arc-segmented arc-segmented--full" role="group" aria-label={t('opponentGroup')}>
        {OPPONENTS.map((o) => (
          <button type="button" key={o} aria-pressed={o === opponent} disabled={disabled} onClick={() => o !== opponent && onChange(variant, o)}>
            {t(OPPONENT_KEY[o])}
          </button>
        ))}
      </div>
    </div>
  );
}
