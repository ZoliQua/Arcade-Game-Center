import { useEffect, useMemo, useRef, type Dispatch } from 'react';
import { chooseAction, chooseRemoval } from '../logic/ai';
import { removable } from '../logic/game';
import { aiSide, isAI, type Play, type PlayAction } from '../logic/play';
import { seededRng } from '../logic/rng';

/** Pause before the AI answers, so the player sees their own move first. */
export const AI_DELAY_MS = 350;
/** Pause between the AI's mill and its removal, so the player sees both steps. */
export const AI_REMOVE_DELAY_MS = 500;

/**
 * Plays the AI's turn off the render path, once per AI turn: the move `delayMs` after the human's, and,
 * when it closes a mill, the removal it planned `removeDelayMs` later as a second visible step. Any
 * change of the position, a pause or a dialog (`enabled` false) cancels the pending step, and the reducer
 * ignores a step computed for an older revision, so a resumed game answers exactly once. A restored game
 * with the AI's removal pending searches the removal afresh. Returns the piece the AI is about to take
 * during that removal step (else null), so the board can mark it before it disappears.
 */
export function useAITurn(
  play: Play,
  dispatch: Dispatch<PlayAction>,
  enabled: boolean,
  delayMs: number = AI_DELAY_MS,
  removeDelayMs: number = AI_REMOVE_DELAY_MS,
): number | null {
  const { game, opponent, rev } = play;
  const seed = useRef(Math.floor(Math.random() * 0x7fffffff));
  /** The removal chosen with the move, for the revision the move produces. */
  const planned = useRef<{ rev: number; point: number } | null>(null);
  const aiToMove = enabled && isAI(opponent) && game.result === null && game.toMove === aiSide(play);

  const removing = aiToMove && game.pendingRemoval && isAI(opponent);
  // The piece to take, fixed once per position: the removal planned with the move, or a fresh search for a
  // restored game. The timer below takes exactly this piece, so what the board marks is what disappears.
  // chooseRemoval runs in this useMemo once per position, not on every render.
  const target = useMemo(() => {
    if (!removing || !isAI(opponent)) return null;
    const plan = planned.current;
    if (plan && plan.rev === rev && removable(game).includes(plan.point)) return plan.point;
    return chooseRemoval(game, opponent, seededRng((seed.current + rev * 7919) >>> 0));
  }, [removing, game, opponent, rev]);

  useEffect(() => {
    if (!aiToMove || !isAI(opponent)) return;
    const rng = () => seededRng((seed.current + rev * 7919) >>> 0);
    if (game.pendingRemoval) {
      if (target === null) return;
      const id = window.setTimeout(() => {
        planned.current = null;
        dispatch({ type: 'aiRemove', point: target, rev });
      }, Math.max(0, removeDelayMs));
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => {
      const action = chooseAction(game, opponent, rng());
      planned.current = action.remove === null ? null : { rev: rev + 1, point: action.remove };
      dispatch({ type: 'ai', move: action.move, rev });
    }, Math.max(0, delayMs));
    return () => window.clearTimeout(id);
  }, [aiToMove, game, opponent, rev, delayMs, removeDelayMs, dispatch, target]);
  return target;
}
