import { useEffect, useRef, type Dispatch } from 'react';
import { chooseMove } from '../logic/ai';
import { aiSide, isAI, type Play, type PlayAction } from '../logic/play';
import { seededRng } from '../logic/rng';

/** Pause before the AI answers, so the player sees their own move first. */
export const AI_DELAY_MS = 350;

/**
 * Plays the AI's move `delayMs` after the human's, once per AI turn: any change of the position, a
 * pause or a dialog (`enabled` false) cancels the pending move, and the reducer ignores a move
 * computed for an older position, so a resumed game, or a human pass, answers exactly once.
 */
export function useAITurn(play: Play, dispatch: Dispatch<PlayAction>, enabled: boolean, delayMs: number = AI_DELAY_MS): void {
  const { game, opponent } = play;
  const seed = useRef(Math.floor(Math.random() * 0x7fffffff));
  const aiToMove = enabled && isAI(opponent) && game.result === null && game.toMove === aiSide(play);

  useEffect(() => {
    if (!aiToMove || !isAI(opponent)) return;
    const at = game.history.length;
    const id = window.setTimeout(() => {
      const sq = chooseMove(game, opponent, seededRng((seed.current + at * 7919) >>> 0));
      dispatch({ type: 'ai', sq, at });
    }, Math.max(0, delayMs));
    return () => window.clearTimeout(id);
  }, [aiToMove, game, opponent, delayMs, dispatch]);
}
