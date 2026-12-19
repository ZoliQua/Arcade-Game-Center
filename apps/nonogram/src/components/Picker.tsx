import { formatNumber, useLang, useMessages } from '../arcade';
import { MESSAGES } from '../i18n';
import { SIZES, type Picture } from '../pictures/types';
import styles from '../NonogramGame.module.css';

export type PickerProps = {
  pictures: readonly Picture[];
  currentId: string;
  /** Best score per solved picture id. */
  solved: Readonly<Record<string, number>>;
  disabled?: boolean;
  onPick: (id: string) => void;
};

/** The pictures of the shown set, grouped by size; solved ones carry a ✓ and their best score. */
export function Picker({ pictures, currentId, solved, disabled, onPick }: PickerProps) {
  const t = useMessages(MESSAGES);
  const [lang] = useLang();
  return (
    <div className={styles.picker}>
      {SIZES.map((size) => {
        const group = pictures.filter((p) => p.size === size);
        return (
          <div key={size} role="group" aria-label={t('sizeGroup', { n: size })} className={styles.pickGroup}>
            <h3 className={styles.pickHead} aria-hidden="true">
              {t('sizeGroup', { n: size })}
            </h3>
            {group.length === 0 && <p className={styles.note}>{t('pickerEmpty')}</p>}
            <div className={styles.pickList}>
              {group.map((p) => {
                const best = solved[p.id];
                const name = p.names[lang];
                return (
                  <button
                    type="button"
                    key={p.id}
                    className={styles.pick}
                    aria-pressed={p.id === currentId}
                    data-solved={best !== undefined ? 'true' : undefined}
                    aria-label={best !== undefined ? `${name}, ${t('solvedMark', { best: formatNumber(best, lang) })}` : name}
                    disabled={disabled}
                    onClick={() => onPick(p.id)}
                  >
                    <span>{name}</span>
                    {best !== undefined && (
                      <span className={styles.pickBest} aria-hidden="true">
                        ✓ {formatNumber(best, lang)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
