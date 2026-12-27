import type { DuelDifficulty } from '../arcade';
import { counts, flipsFor, opponent as other, type Side } from './board';
import { newGame, play, type GameState } from './game';
import type { Opponent } from './session';

/** What the UI holds: the game plus who is who. Dark always moves first; the human picks a colour. */
export type Play = {
  opponent: Opponent;
  human: Side;
  game: GameState;
  /** Positions before each of the human's moves against the AI, for undo (easy only). */
  past: GameState[];
  /** The game ended by the Finish button, not by the board. */
  resigned: boolean;
};

export type PlayAction =
  /** `at` = history length the move was meant for; a stale move is ignored. */
  | { type: 'move'; sq: number; at: number }
  | { type: 'ai'; sq: number; at: number }
  | { type: 'undo' }
  | { type: 'resign' }
  | { type: 'new'; opponent: Opponent; human: Side };

export const isAI = (o: Opponent): o is DuelDifficulty => o !== 'pvp';

export function initPlay(opponent: Opponent, human: Side, game: GameState = newGame()): Play {
  return { opponent, human, game, past: [], resigned: false };
}

/**
 * The side whose result the run stats record: the human's against the AI; in a two-player game (where the
 * stored `human` colour is only a leftover) the first player, dark, like white in Dama.
 */
export const statsSide = (p: Pick<Play, 'opponent' | 'human'>): Side => (isAI(p.opponent) ? p.human : 'dark');

export const aiSide = (p: Pick<Play, 'human'>): Side => other(p.human);

export function playReducer(state: Play, action: PlayAction): Play {
  const { game } = state;
  switch (action.type) {
    case 'move':
    case 'ai': {
      if (game.result || action.at !== game.history.length) return state;
      const human = action.type === 'move';
      // The AI moves only for its own side; a human move against the AI only for the human's side.
      if (isAI(state.opponent) && human !== (game.toMove === state.human)) return state;
      if (flipsFor(game.board, game.toMove, action.sq).length === 0) return state;
      const past = human && state.opponent === 'easy' ? [...state.past, game] : state.past;
      return { ...state, game: play(game, action.sq), past };
    }
    case 'undo': {
      if (state.opponent !== 'easy' || game.result || state.past.length === 0) return state;
      return { ...state, game: state.past[state.past.length - 1]!, past: state.past.slice(0, -1) };
    }
    case 'resign': {
      if (game.result) return state;
      const loser = isAI(state.opponent) ? state.human : game.toMove;
      return { ...state, game: { ...game, passed: null, result: { winner: other(loser), ...counts(game.board) } }, resigned: true };
    }
    case 'new':
      return initPlay(action.opponent, action.human);
  }
}

/** Moves the keyboard cursor one step, staying on the 8×8 board. */
export function moveCursor(sq: number, dir: 'up' | 'down' | 'left' | 'right'): number {
  const r = Math.floor(sq / 8);
  const c = sq % 8;
  const nr = dir === 'up' ? r - 1 : dir === 'down' ? r + 1 : r;
  const nc = dir === 'left' ? c - 1 : dir === 'right' ? c + 1 : c;
  return nr < 0 || nr > 7 || nc < 0 || nc > 7 ? sq : nr * 8 + nc;
}
