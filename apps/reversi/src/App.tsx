import { ArcadeShell } from './arcade';
import { ReversiGame } from './ReversiGame';

export default function App() {
  return (
    <ArcadeShell gameId="reversi">
      <ReversiGame />
    </ArcadeShell>
  );
}
