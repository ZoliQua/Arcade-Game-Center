import { useMessages } from '../arcade';
import { LAYOUT_KEY, MESSAGES } from '../i18n';
import { LAYOUTS, type LayoutId } from '../logic/layouts';
import styles from '../MahjongGame.module.css';

export type SetupProps = {
  layout: LayoutId;
  onChange: (layout: LayoutId) => void;
  /** While a "Start over?" card waits, the picker is locked (so Enter on it goes to the card). */
  disabled?: boolean;
};

/** Picks one of the five layouts; every button names it and says how many tiles it has. */
export function Setup({ layout, onChange, disabled = false }: SetupProps) {
  const t = useMessages(MESSAGES);
  return (
    <div className={styles.layouts} role="group" aria-label={t('layoutGroup')}>
      {LAYOUTS.map((l) => (
        <button type="button" key={l.id} className={styles.layoutBtn} aria-pressed={l.id === layout} data-layout={l.id} disabled={disabled} onClick={() => l.id !== layout && onChange(l.id)}>
          <span className={styles.layoutName}>{t(LAYOUT_KEY[l.id])}</span>
          <span className={styles.layoutCount}>{t('layoutTiles', { tiles: l.slots.length })}</span>
        </button>
      ))}
    </div>
  );
}
