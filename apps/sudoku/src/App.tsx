import { ArcadeShell } from './arcade';
import { SudokuGame } from './SudokuGame';

export default function App() {
  return (
    <ArcadeShell gameId="sudoku">
      <SudokuGame />
    </ArcadeShell>
  );
}
