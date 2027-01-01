import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyLang } from './arcade';
import { TOUCH_LIFT } from './components/Field';
import { MissileDefenseGame } from './MissileDefenseGame';
import { cardClick, field, installGameEnv, restoreGameEnv, saved, tapField } from './test/gameEnv';
import { setCoarsePointer } from './test/touchEnv';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  setCoarsePointer(true);
  installGameEnv();
});
afterEach(() => restoreGameEnv());

describe('Missile defence touch controls', () => {
  it('the field sits in a touch frame that keeps the page from scrolling', () => {
    render(<MissileDefenseGame />);
    const frame = screen.getByTestId('md-frame');
    expect(frame.classList.contains('arc-board-touch')).toBe(true);
    expect(frame.contains(field())).toBe(true);
  });

  it('a touch fires 12 units above the finger', () => {
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Start');
    tapField(200, 150, 'touch');
    expect(TOUCH_LIFT).toBe(12);
    // Nothing is drawn in the live region for a good shot.
    expect(screen.getByTestId('md-live').textContent).toBe('');
    unmount();
    expect(saved()?.interceptors[0]).toMatchObject({ tx: 200, ty: 138 });
  });

  it('a mouse press fires at the pointer itself', () => {
    render(<MissileDefenseGame />);
    cardClick('Start');
    tapField(200, 150, 'mouse');
    act(() => void fireEvent.click(screen.getByRole('button', { name: 'Pause' })));
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(saved()?.interceptors[0]).toMatchObject({ tx: 200, ty: 150 });
  });

  it('shows touch help instead of the key list', () => {
    render(<MissileDefenseGame />);
    expect(screen.getByRole('list', { name: 'Touch controls' }).textContent).toContain('Tap the sky');
  });

  it('the full-screen button toggles the immersive mode', () => {
    render(<MissileDefenseGame />);
    fireEvent.click(screen.getByRole('button', { name: /Full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /Exit full screen/ }));
    expect(document.documentElement.dataset.arcadeImmersive).toBeUndefined();
  });
});
