import { useEffect, useRef, useState } from 'react';
import type { ArcadeDemoProps } from '../arcade';
import { StaticBoard } from '../components/StaticBoard';
import { chooseMove } from '../logic/ai';
import { legalMoves } from '../logic/board';
import { newGame, play, type GameState } from '../logic/game';
import { seededRng } from '../logic/rng';
import styles from '../ReversiGame.module.css';

export const DEMO_MOVE_MS = 600;
export const DEMO_RESTART_MS = 2400;
/** Thinking budget per move: the demo must never stall the landing page. */
const THINK_MS = 60;

/** A round opens with 2–4 random legal plies, so the deterministic medium AI does not replay one game. */
const openingPlies = (rng: () => number) => 2 + Math.floor(rng() * 3);

/**
 * Attract mode for the portal landing page: a few random opening plies, then the real engine plays the
 * medium AI against itself; after the result the next round starts. No input, no stats, no saves;
 * frozen while `active` is false.
 */
export function ReversiDemo({ active = true }: ArcadeDemoProps) {
  const rngRef = useRef<() => number>();
  if (!rngRef.current) rngRef.current = seededRng((Date.now() ^ 0x4e7e) >>> 0);
  const [round, setRound] = useState(0);
  const [opening, setOpening] = useState(() => openingPlies(rngRef.current as () => number));
  const [game, setGame] = useState<GameState>(newGame);
  const done = game.result !== null;

  useEffect(() => {
    if (!active) return;
    const rng = rngRef.current as () => number;
    const id = window.setTimeout(
      () => {
        if (done) {
          setRound((r) => r + 1);
          setOpening(openingPlies(rng));
          setGame(newGame());
          return;
        }
        const moves = legalMoves(game.board, game.toMove);
        const sq = opening > 0 ? moves[Math.floor(rng() * moves.length)]! : chooseMove(game, 'medium', rng, THINK_MS);
        if (opening > 0) setOpening(opening - 1);
        setGame(play(game, sq));
      },
      done ? DEMO_RESTART_MS : DEMO_MOVE_MS,
    );
    return () => window.clearTimeout(id);
  }, [active, game, done, opening]);

  return (
    <div className={`arc-demo ${styles.demo}`} aria-hidden="true" data-round={round} data-plies={game.history.length}>
      <StaticBoard board={game.board} />
    </div>
  );
}

export default ReversiDemo;
