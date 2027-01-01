import { ArcadeShell } from './arcade';
import { MissileDefenseGame } from './MissileDefenseGame';

export default function App() {
  return (
    <ArcadeShell gameId="missiledefense">
      <MissileDefenseGame />
    </ArcadeShell>
  );
}
