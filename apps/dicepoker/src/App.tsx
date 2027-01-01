import { ArcadeShell } from './arcade';
import { DicePokerGame } from './DicePokerGame';

export default function App() {
  return (
    <ArcadeShell gameId="dicepoker">
      <DicePokerGame />
    </ArcadeShell>
  );
}
