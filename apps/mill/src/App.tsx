import { ArcadeShell } from './arcade';
import { MillGame } from './MillGame';

export default function App() {
  return (
    <ArcadeShell gameId="mill">
      <MillGame />
    </ArcadeShell>
  );
}
