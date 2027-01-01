import { useEffect, useRef, useState } from 'react';
import type { ArcadeDemoProps } from '../arcade';
import { StaticBoard } from '../components/StaticBoard';
import { chooseAction, chooseRemoval } from '../logic/ai';
import { legalMoves, newGame, play, remove, removable, type GameState } from '../logic/game';
import { seededRng } from '../logic/rng';
import styles from '../MillGame.module.css';

/** One action (a move, or the removal after a mill) every 700 ms. */
export const DEMO_ACTION_MS = 700;
export const DEMO_RESTART_MS = 2400;
/** Thinking budget per action: the demo must never stall the landing page. */
const THINK_MS = 60;

/** A round opens with 4–8 random actions, so the medium AI, which uses no randomness, does not replay one game. */
const openingActions = (rng: () => number) => 4 + Math.floor(rng() * 5);

const pick = <T,>(items: T[], rng: () => number): T => items[Math.floor(rng() * items.length)]!;

/**
 * Attract mode for the portal landing page: a few random opening actions, then the real engine plays the
 * medium AI against itself; a mill and its removal are two separate actions. After the result the next round
 * starts. No input, no stats, no saves; frozen while `active` is false.
 */
export function MillDemo({ active = true }: ArcadeDemoProps) {
  const rngRef = useRef<() => number>();
  if (!rngRef.current) rngRef.current = seededRng((Date.now() ^ 0x6d11) >>> 0);
  const [round, setRound] = useState(0);
  const [actions, setActions] = useState(0);
  const [opening, setOpening] = useState(() => openingActions(rngRef.current as () => number));
  const [game, setGame] = useState<GameState>(newGame);
  const done = game.result !== null;

  useEffect(() => {
    if (!active) return;
    const rng = rngRef.current as () => number;
    const id = window.setTimeout(
      () => {
        if (done) {
          setRound((r) => r + 1);
          setActions(0);
          setOpening(openingActions(rng));
          setGame(newGame());
          return;
        }
        const random = opening > 0;
        if (random) setOpening(opening - 1);
        if (game.pendingRemoval) {
          const point = random ? pick(removable(game), rng) : chooseRemoval(game, 'medium', rng, THINK_MS);
          setGame(remove(game, point));
        } else {
          const move = random ? pick(legalMoves(game), rng) : chooseAction(game, 'medium', rng, THINK_MS).move;
          setGame(play(game, move));
        }
        setActions((n) => n + 1);
      },
      done ? DEMO_RESTART_MS : DEMO_ACTION_MS,
    );
    return () => window.clearTimeout(id);
  }, [active, game, done, opening]);

  return (
    <div className={`arc-demo ${styles.demo}`} aria-hidden="true" data-round={round} data-actions={actions}>
      <StaticBoard board={game.board} millLine={game.pendingRemoval ? game.millLine : null} />
    </div>
  );
}

export default MillDemo;
