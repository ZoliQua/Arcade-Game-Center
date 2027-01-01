import { useEffect, type Dispatch } from 'react';
import { aiStep, type Play, type PlayAction } from '../logic/play';

/** One visible AI action (a roll, its hold, the row it writes) per step. */
export const AI_STEP_MS = 700;

/**
 * Plays the AI's turn off the render path: every `stepMs` the next action for the current position
 * (see `aiStep`). A pause, a dialog (`enabled` false) or any change cancels the pending step, and the
 * reducer ignores a step planned for an older revision, so a resumed game goes on exactly once.
 */
export function useAITurn(play: Play, dispatch: Dispatch<PlayAction>, enabled: boolean, stepMs: number = AI_STEP_MS): void {
  const aiToPlay = enabled && play.state.turn === 'ai' && !play.state.over && !play.finished;
  useEffect(() => {
    if (!aiToPlay) return;
    const id = window.setTimeout(() => {
      const action = aiStep(play);
      if (action) dispatch(action);
    }, Math.max(0, stepMs));
    return () => window.clearTimeout(id);
  }, [aiToPlay, play, stepMs, dispatch]);
}
