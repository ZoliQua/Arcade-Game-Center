import { describe, expect, it } from 'vitest';
import { legalMoves, play, remove } from '../logic/game';
import { isMillSession, toSession } from '../logic/session';
import { aiMillFixture, aiToMoveFixture, humanRemovalFixture, lastMoveFixture } from './mill';

describe('test fixtures', () => {
  it('are valid saves', () => {
    for (const s of [aiMillFixture(), aiToMoveFixture(), humanRemovalFixture(), lastMoveFixture()]) {
      expect(isMillSession(JSON.parse(JSON.stringify(toSession('easy', 'light', s, 1))))).toBe(true);
    }
  });

  it('the last-move fixture ends with a light win', () => {
    const s = lastMoveFixture();
    expect(legalMoves(s).some((m) => m.from === 3 && m.to === 2)).toBe(true);
    const after = remove(play(s, { from: 3, to: 2 }), 16);
    expect(after.result).toEqual({ winner: 'light', reason: 'pieces' });
  });

  it('the removal fixture waits for light to remove', () => {
    const s = humanRemovalFixture();
    expect(s.pendingRemoval).toBe(true);
    expect(s.toMove).toBe('light');
  });
});
