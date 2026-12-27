import { useMessages } from '../arcade';
import { MESSAGES } from '../i18n';

export type SetupProps = {
  hard: boolean;
  onChange: (hard: boolean) => void;
  /** While a "Start over?" card waits, the switch is locked (so Enter on it goes to the card). */
  disabled?: boolean;
};

/** Hard mode switch: every right letter stays in place and every present letter is used again. */
export function Setup({ hard, onChange, disabled = false }: SetupProps) {
  const t = useMessages(MESSAGES);
  return (
    <label className="arc-field" title={t('hardModeDesc')}>
      <input type="checkbox" checked={hard} disabled={disabled} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span>
        {t('hardMode')}
        <small style={{ display: 'block', opacity: 0.7, fontSize: 11 }}>{t('hardModeDesc')}</small>
      </span>
    </label>
  );
}

export default Setup;
