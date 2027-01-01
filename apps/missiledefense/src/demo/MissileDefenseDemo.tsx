import { useEffect, useRef, useState } from 'react';
import { useDental, type ArcadeDemoProps } from '../arcade';
import { Field } from '../components/Field';
import { DEMO_FRAME_MS, demoFrame, freshDemo, type DemoSim } from '../logic/demo';
import styles from './MissileDefenseDemo.module.css';

const NO_CROSSHAIR = () => null;

/**
 * Attract mode for the portal landing page: the real engine, played by the autopilot, one interceptor per missile.
 * It plays a seeded run, starts the next after a game over, and does nothing while `active` is false. No keyboard,
 * no stats, no saves, no sound; the one timer is cleared on unmount. `initial` is a seam for tests.
 */
export function MissileDefenseDemo({ active = true, initial }: ArcadeDemoProps & { initial?: DemoSim }) {
  const simRef = useRef<DemoSim>(initial ?? freshDemo(1));
  const [view, setView] = useState(simRef.current);
  const [dental] = useDental();

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      simRef.current = demoFrame(simRef.current);
      setView(simRef.current);
    }, DEMO_FRAME_MS);
    return () => window.clearInterval(id);
  }, [active]);

  const s = view.state;
  return (
    <div
      className={`arc-demo ${styles.demo}`}
      aria-hidden="true"
      data-run={view.run}
      data-wave={s.wave}
      data-tick={s.tick}
      data-score={s.score}
      data-shots={view.shots}
      data-phase={s.phase}
      data-dental={dental ? 'on' : 'off'}
    >
      <div className={styles.frame}>
        <Field state={s} source={() => simRef.current.state} crosshair={NO_CROSSHAIR} label="" dental={dental} />
      </div>
    </div>
  );
}

export default MissileDefenseDemo;
