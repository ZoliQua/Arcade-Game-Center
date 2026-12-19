import { ArcadeShell } from './arcade';
import { NonogramGame } from './NonogramGame';

export default function App() {
  return (
    <ArcadeShell gameId="nonogram">
      <NonogramGame />
    </ArcadeShell>
  );
}
