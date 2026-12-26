import { ArcadeShell } from './arcade';
import { WordGuessGame } from './WordGuessGame';

export default function App() {
  return (
    <ArcadeShell gameId="wordguess">
      <WordGuessGame />
    </ArcadeShell>
  );
}
