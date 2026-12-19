import { ArcadeShell } from './arcade';
import { DamaGame } from './DamaGame';

export default function App() {
  return (
    <ArcadeShell gameId="dama">
      <DamaGame />
    </ArcadeShell>
  );
}
