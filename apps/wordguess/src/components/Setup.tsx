import { useMessages } from '../arcade';
import { MESSAGES } from '../i18n';

export type SetupProps = {
  hard: boolean;
  onChange: (hard: boolean) => void;
};

/** Hard mode switch: every right letter stays in place and every present letter is used again. */
export function Setup({ hard, onChange }: SetupProps) {
  const t = useMessages(MESSAGES);
  return (
    <label className="arc-field" title={t('hardModeDesc')}>
      <input type="checkbox" checked={hard} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span>
        {t('hardMode')}
        <small style={{ display: 'block', opacity: 0.7, fontSize: 11 }}>{t('hardModeDesc')}</small>
      </span>
    </label>
  );
}

export default Setup;
