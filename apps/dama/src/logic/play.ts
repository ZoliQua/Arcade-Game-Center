import type { DuelDifficulty } from '../arcade';
import { agreeDraw, applyMove, newGame, resign, type GameState } from './game';
import type { Move } from './moves';
import type { Opponent } from './session';
import type { Variant } from './types';

/** The human always plays white; the AI (when there is one) plays black. */
export type Play = {
  variant: Variant;
  opponent: Opponent;
  game: GameState;
  /** Positions before each of the human's moves against the AI, for undo (easy only). */
  past: GameState[];
  /** The last move made, for the corner brackets. */
  last: { from: number; to: number } | null;
};

export type PlayAction =
  /** `at` = history length the move was meant for; a stale move is ignored. */
  | { type: 'move'; move: Move; at: number }
  | { type: 'ai'; move: Move; at: number }
  | { type: 'undo' }
  | { type: 'resign' }
  | { type: 'agree' }
  | { type: 'new'; variant: Variant; opponent: Opponent };

export const isAI = (opponent: Opponent): opponent is DuelDifficulty => opponent !== 'pvp';

export function initPlay(variant: Variant, opponent: Opponent, game: GameState = newGame(variant)): Play {
  return { variant, opponent, game, past: [], last: null };
}

const lastOf = (m: Move) => ({ from: m.from, to: m.path[m.path.length - 1]! });

export function playReducer(play: Play, action: PlayAction): Play {
  const { game } = play;
  switch (action.type) {
    case 'move':
    case 'ai': {
      if (game.result || action.at !== game.history.length) return play;
      const human = action.type === 'move';
      // The AI moves only for black; a human move against the AI only for white.
      if (isAI(play.opponent) && human === (game.toMove === 'black')) return play;
      const past = human && play.opponent === 'easy' ? [...play.past, game] : play.past;
      return { ...play, game: applyMove(game, action.move), past, last: lastOf(action.move) };
    }
    case 'undo': {
      if (play.opponent !== 'easy' || game.result || play.past.length === 0) return play;
      return { ...play, game: play.past[play.past.length - 1]!, past: play.past.slice(0, -1), last: null };
    }
    case 'resign':
      return game.result ? play : { ...play, game: resign(game, isAI(play.opponent) ? 'white' : game.toMove) };
    case 'agree':
      return game.result ? play : { ...play, game: agreeDraw(game) };
    case 'new':
      return initPlay(action.variant, action.opponent);
  }
}
