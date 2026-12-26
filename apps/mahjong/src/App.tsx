import { ArcadeShell } from './arcade';
import { MahjongGame } from './MahjongGame';

export default function App() {
  return (
    <ArcadeShell gameId="mahjong">
      <MahjongGame />
    </ArcadeShell>
  );
}
