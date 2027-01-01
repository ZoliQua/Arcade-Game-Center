import { useEffect, useRef, useState } from 'react';
import { useDental, useMessages, type ArcadeDemoProps } from '../arcade';
import { DieView } from '../components/DieView';
import { MESSAGES, ROW_KEY } from '../i18n';
import { DEMO_ACTION_MS, DEMO_RESTART_MS, demoStep, freshDemo } from '../logic/demo';
import { makeRng } from '../logic/rng';
import { isComplete, ROWS, sheetTotal } from '../logic/sheet';
import styles from './DicePokerDemo.module.css';

/**
 * Attract mode for the portal landing page: the medium AI plays a solo sheet on the real engine, one action
 * every 700 ms, and starts a new sheet after a finished one. No input, no stats, no saves; frozen while
 * `active` is false.
 */
export function DicePokerDemo({ active = true }: ArcadeDemoProps) {
  const m = useMessages(MESSAGES);
  const [dental] = useDental();
  const seedRef = useRef<number>();
  if (seedRef.current === undefined) seedRef.current = (Date.now() ^ 0x5d1ce) >>> 0;
  const [round, setRound] = useState(0);
  const [actions, setActions] = useState(0);
  const [s, setS] = useState(() => freshDemo(makeRng(seedRef.current as number).state()));
  const done = isComplete(s.sheet);

  useEffect(() => {
    if (!active) return;
    const id = window.setTimeout(
      () => {
        if (done) {
          const seed = ((s.rng ^ 0x9e3779b1) + 1) >>> 0;
          setRound((r) => r + 1);
          setActions(0);
          setS(freshDemo(seed));
          return;
        }
        setS(demoStep(s));
        setActions((n) => n + 1);
      },
      done ? DEMO_RESTART_MS : DEMO_ACTION_MS,
    );
    return () => window.clearTimeout(id);
  }, [active, s, done]);

  return (
    <div className={`arc-demo ${styles.demo}`} aria-hidden="true" data-round={round} data-actions={actions} data-dental={dental ? 'true' : 'false'}>
      <div className={styles.dice}>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={styles.die} data-held={(s.dice !== null && s.held[i]) || undefined} data-die={i} data-face={s.dice?.[i]}>
            <DieView face={s.dice?.[i] ?? null} dental={dental} />
          </span>
        ))}
      </div>
      <div className={styles.sheet}>
        {ROWS.map((row) => (
          <div key={row} className={styles.row} data-row={row} data-filled={s.sheet[row] !== undefined || undefined}>
            <span>{m(ROW_KEY[row])}</span>
            <span>{s.sheet[row] ?? ''}</span>
          </div>
        ))}
        <div className={styles.row} data-total="" data-testid="demo-total">
          <span>{m('rowTotal')}</span>
          <span>{sheetTotal(s.sheet)}</span>
        </div>
      </div>
    </div>
  );
}

export default DicePokerDemo;
