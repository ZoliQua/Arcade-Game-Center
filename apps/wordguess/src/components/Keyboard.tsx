import { useMessages } from '../arcade';
import { MARK_KEY, MARK_SYMBOL, MESSAGES } from '../i18n';
import type { WordLang } from '../logic/letters';
import type { Mark } from '../logic/mark';
import { BACK, ENTER, LAYOUTS } from './layouts';
import styles from '../WordGuessGame.module.css';

export type KeyboardProps = {
  lang: WordLang;
  marks: ReadonlyMap<string, Mark>;
  disabled?: boolean;
  onUnit: (unit: string) => void;
  onEnter: () => void;
  onBackspace: () => void;
};

export function Keyboard({ lang, marks, disabled = false, onUnit, onEnter, onBackspace }: KeyboardProps) {
  const t = useMessages(MESSAGES);
  return (
    <div className={styles.keyboard} role="group" aria-label={t('keyboardLabel')} data-testid="wordguess-keyboard" data-lang={lang}>
      {LAYOUTS[lang].map((row, r) => (
        <div className={styles.keyRow} key={r}>
          {row.map((key) => {
            if (key === ENTER || key === BACK) {
              const enter = key === ENTER;
              return (
                <button
                  key={key}
                  type="button"
                  className={`${styles.key} ${styles.keyWide}`}
                  data-key={enter ? 'enter' : 'backspace'}
                  aria-label={t(enter ? 'keyEnter' : 'keyDelete')}
                  disabled={disabled}
                  onClick={enter ? onEnter : onBackspace}
                >
                  <span aria-hidden="true">{key}</span>
                </button>
              );
            }
            const mark = marks.get(key);
            return (
              <button
                key={key}
                type="button"
                className={styles.key}
                data-unit={key}
                data-mark={mark}
                data-len={key.length}
                aria-label={mark ? t('keyLabel', { unit: key.toUpperCase(), mark: t(MARK_KEY[mark]) }) : key.toUpperCase()}
                disabled={disabled}
                onClick={() => onUnit(key)}
              >
                {key.toUpperCase()}
                {mark && (
                  <span className={styles.mark} aria-hidden="true">
                    {MARK_SYMBOL[mark]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
