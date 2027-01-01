import { useMessages } from '../arcade';
import { MESSAGES, MODE_KEY } from '../i18n';
import { MODES, type Mode } from '../logic/play';

export type SetupProps = {
  mode: Mode;
  onChange: (mode: Mode) => void;
  /** While a confirm card waits, the setup is locked (so Enter on it goes to the card). */
  disabled?: boolean;
};

/** Solo, or one of the three AI levels. */
export function Setup({ mode, onChange, disabled = false }: SetupProps) {
  const t = useMessages(MESSAGES);
  return (
    <div className="arc-segmented arc-segmented--full" role="group" aria-label={t('modeGroup')}>
      {MODES.map((m) => (
        <button type="button" key={m} aria-pressed={m === mode} disabled={disabled} onClick={() => m !== mode && onChange(m)}>
          {t(MODE_KEY[m])}
        </button>
      ))}
    </div>
  );
}

export default Setup;
