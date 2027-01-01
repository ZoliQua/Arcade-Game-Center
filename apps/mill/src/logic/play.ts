import type { DuelDifficulty } from '../arcade';
import { opponent as other, type Side } from './board';
import { legalMoves, newGame, play, removable, remove, resign, type GameState, type Move } from './game';
import type { Opponent } from './session';

/** What the UI holds: the game plus who is who. Light always moves first; the human picks a side. */
export type Play = {
  opponent: Opponent;
  human: Side;
  game: GameState;
  /** Positions before each of the human's moves against the AI, for undo (easy only). */
  past: GameState[];
  /** The game ended by the Finish button, not on the board. */
  resigned: boolean;
  /**
   * Bumped by every change of the game (never reset, not saved). An action names the revision it was
   * meant for, so a move computed for an older position is ignored. (`history` is capped, so its length
   * cannot serve.)
   */
  rev: number;
};

export type PlayAction =
  | { type: 'move'; move: Move; rev: number }
  | { type: 'remove'; point: number; rev: number }
  | { type: 'ai'; move: Move; rev: number }
  | { type: 'aiRemove'; point: number; rev: number }
  | { type: 'undo' }
  | { type: 'resign' }
  | { type: 'new'; opponent: Opponent; human: Side };

export const isAI = (o: Opponent): o is DuelDifficulty => o !== 'pvp';

export function initPlay(opponent: Opponent, human: Side, game: GameState = newGame(), rev = 0): Play {
  return { opponent, human, game, past: [], resigned: false, rev };
}

/**
 * The side whose result the run stats record: the human's against the AI; in a two-player game (where the
 * stored `human` side is only a leftover) the first player, light.
 */
export const statsSide = (p: Pick<Play, 'opponent' | 'human'>): Side => (isAI(p.opponent) ? p.human : 'light');

export const aiSide = (p: Pick<Play, 'human'>): Side => other(p.human);

/** Whether the side to move is the one this action may act for. */
function mayAct(state: Play, byHuman: boolean): boolean {
  return !isAI(state.opponent) || byHuman === (state.game.toMove === state.human);
}

export function playReducer(state: Play, action: PlayAction): Play {
  const { game } = state;
  switch (action.type) {
    case 'move':
    case 'ai': {
      if (game.result || game.pendingRemoval || action.rev !== state.rev) return state;
      const byHuman = action.type === 'move';
      if (!mayAct(state, byHuman)) return state;
      const { from, to } = action.move;
      if (!legalMoves(game).some((m) => m.from === from && m.to === to)) return state;
      const past = byHuman && state.opponent === 'easy' ? [...state.past, game] : state.past;
      return { ...state, game: play(game, action.move), past, rev: state.rev + 1 };
    }
    case 'remove':
    case 'aiRemove': {
      if (game.result || !game.pendingRemoval || action.rev !== state.rev) return state;
      if (!mayAct(state, action.type === 'remove')) return state;
      if (!removable(game).includes(action.point)) return state;
      return { ...state, game: remove(game, action.point), rev: state.rev + 1 };
    }
    case 'undo': {
      if (state.opponent !== 'easy' || game.result || state.past.length === 0) return state;
      return { ...state, game: state.past[state.past.length - 1]!, past: state.past.slice(0, -1), rev: state.rev + 1 };
    }
    case 'resign': {
      if (game.result) return state;
      const loser = isAI(state.opponent) ? state.human : game.toMove;
      return { ...state, game: resign(game, loser), resigned: true, rev: state.rev + 1 };
    }
    case 'new':
      return initPlay(action.opponent, action.human, newGame(), state.rev + 1);
  }
}
