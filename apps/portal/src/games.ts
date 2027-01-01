import type { ComponentType } from 'react';
import type { ArcadeDemoProps, ArcadeGameId, ArcadeGameProps } from '@arcade/kit';
import { TetrisDemo, TetrisGame } from '@arcade/tetris';
import { SnakeDemo, SnakeGame } from '@arcade/snake';
import { Game2048, Game2048Demo } from '@arcade/2048';
import { PacmanDemo, PacmanGame } from '@arcade/pacman';
import { GomokuDemo, GomokuGame } from '@arcade/gomoku';
import { TicTacToeDemo, TicTacToeGame } from '@arcade/tictactoe';
import { BreakoutDemo, BreakoutGame } from '@arcade/breakout';
import { SpaceInvadersDemo, SpaceInvadersGame } from '@arcade/invaders';
import { ConnectFourDemo, ConnectFourGame } from '@arcade/connect4';
import { NutSortDemo, NutSortGame } from '@arcade/nutsort';
import { HoldemDemo, HoldemGame } from '@arcade/holdem';
import { MinesweeperDemo, MinesweeperGame } from '@arcade/minesweeper';
import { SolitaireDemo, SolitaireGame } from '@arcade/solitaire';
import { UltiDemo, UltiGame } from '@arcade/ulti';
import { SnapszerDemo, SnapszerGame } from '@arcade/snapszer';
import { DamaDemo, DamaGame } from '@arcade/dama';
import { SudokuDemo, SudokuGame } from '@arcade/sudoku';
import { NonogramDemo, NonogramGame } from '@arcade/nonogram';
import { ReversiDemo, ReversiGame } from '@arcade/reversi';
import { MahjongDemo, MahjongGame } from '@arcade/mahjong';
import { WordGuessDemo, WordGuessGame } from '@arcade/wordguess';
import { MillDemo, MillGame } from '@arcade/mill';
import { DicePokerDemo, DicePokerGame } from '@arcade/dicepoker';
import { MissileDefenseDemo, MissileDefenseGame } from '@arcade/missiledefense';

export type GameModule = {
  Game: ComponentType<ArcadeGameProps>;
  Demo: ComponentType<ArcadeDemoProps>;
};

/** Every playable game and its landing-page attract-mode demo. */
export const GAME_MODULES: Record<ArcadeGameId, GameModule> = {
  tetris: { Game: TetrisGame, Demo: TetrisDemo },
  snake: { Game: SnakeGame, Demo: SnakeDemo },
  '2048': { Game: Game2048, Demo: Game2048Demo },
  pacman: { Game: PacmanGame, Demo: PacmanDemo },
  gomoku: { Game: GomokuGame, Demo: GomokuDemo },
  tictactoe: { Game: TicTacToeGame, Demo: TicTacToeDemo },
  breakout: { Game: BreakoutGame, Demo: BreakoutDemo },
  invaders: { Game: SpaceInvadersGame, Demo: SpaceInvadersDemo },
  connect4: { Game: ConnectFourGame, Demo: ConnectFourDemo },
  nutsort: { Game: NutSortGame, Demo: NutSortDemo },
  holdem: { Game: HoldemGame, Demo: HoldemDemo },
  minesweeper: { Game: MinesweeperGame, Demo: MinesweeperDemo },
  solitaire: { Game: SolitaireGame, Demo: SolitaireDemo },
  ulti: { Game: UltiGame, Demo: UltiDemo },
  snapszer: { Game: SnapszerGame, Demo: SnapszerDemo },
  dama: { Game: DamaGame, Demo: DamaDemo },
  sudoku: { Game: SudokuGame, Demo: SudokuDemo },
  nonogram: { Game: NonogramGame, Demo: NonogramDemo },
  reversi: { Game: ReversiGame, Demo: ReversiDemo },
  mahjong: { Game: MahjongGame, Demo: MahjongDemo },
  wordguess: { Game: WordGuessGame, Demo: WordGuessDemo },
  mill: { Game: MillGame, Demo: MillDemo },
  dicepoker: { Game: DicePokerGame, Demo: DicePokerDemo },
  missiledefense: { Game: MissileDefenseGame, Demo: MissileDefenseDemo },
};
