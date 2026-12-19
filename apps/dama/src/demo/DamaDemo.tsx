import { useEffect, useRef, useState } from 'react';
import type { ArcadeDemoProps } from '../arcade';
import { StaticBoard } from '../components/StaticBoard';
import { chooseMove } from '../logic/ai';
import { applyMove, newGame, type GameState } from '../logic/game';
import { seededRng } from '../logic/rng';
import type { Variant } from '../logic/types';
import styles from '../DamaGame.module.css';

export const DEMO_MOVE_MS = 600;
export const DEMO_RESTART_MS = 2400;
/** A game that has not ended after this many plies is restarted (a long shuffle makes a dull demo). */
const MAX_PLIES = 120;
/** Thinking budget per move: the demo must never stall the landing page. */
const THINK_MS = 60;

const VARIANTS: readonly Variant[] = ['hu8', 'intl10'];

/**
 * Attract mode for the portal landing page: the real engine plays the AI against itself (medium
 * level), alternating the 8×8 Hungarian and 10×10 International rule sets between rounds. No
 * input, no stats, no saves; frozen while `active` is false.
 */
export function DamaDemo({ active = true }: ArcadeDemoProps) {
  const rngRef = useRef<() => number>();
  if (!rngRef.current) rngRef.current = seededRng((Date.now() ^ 0xda4a) >>> 0);
  const [round, setRound] = useState(0);
  const [game, setGame] = useState<GameState>(() => newGame(VARIANTS[0]!));
  const done = game.result !== null || game.history.length > MAX_PLIES;

  useEffect(() => {
    if (!active) return;
    const rng = rngRef.current as () => number;
    const id = window.setTimeout(
      () => {
        if (done) {
          const next = round + 1;
          setRound(next);
          setGame(newGame(VARIANTS[next % VARIANTS.length]!));
          return;
        }
        setGame((g) => (g.result ? g : applyMove(g, chooseMove(g, 'medium', rng, THINK_MS))));
      },
      done ? DEMO_RESTART_MS : DEMO_MOVE_MS,
    );
    return () => window.clearTimeout(id);
  }, [active, game, done, round]);

  return (
    <div className={`arc-demo ${styles.demo}`} aria-hidden="true">
      <StaticBoard board={game.board} />
    </div>
  );
}

export default DamaDemo;
