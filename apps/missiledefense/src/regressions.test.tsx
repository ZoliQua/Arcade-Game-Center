import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLang } from './arcade';
import { MissileDefenseGame } from './MissileDefenseGame';
import { field, installGameEnv, key, lastCityFixture, restoreGameEnv, saved, saveRun, sidebarPrimary, tapField } from './test/gameEnv';

beforeEach(() => {
  localStorage.clear();
  applyLang('en', { silent: true });
  installGameEnv();
});
afterEach(() => restoreGameEnv());

const button = (name: string | RegExp) => screen.getByRole('button', { name });
/** A mouse press focuses the control (browsers focus on pointer down), then the click. */
const mouseClick = (el: HTMLElement) =>
  act(() => {
    fireEvent.pointerDown(el, { button: 0 });
    el.focus();
    fireEvent.pointerUp(el, { button: 0 });
    fireEvent.click(el);
  });
const keyOn = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k }));
const keyActive = (k: string) => act(() => void fireEvent.keyDown(document.activeElement ?? window, { key: k }));

describe('overlay shortcuts after a mouse click', () => {
  it('Space on the result card plays again after tapping the field', () => {
    saveRun(lastCityFixture());
    render(<MissileDefenseGame />);
    mouseClick(within(screen.getByRole('dialog')).getByRole('button', { name: /^Resume/ }));
    tapField(100, 100);
    act(() => void vi.advanceTimersByTime(500));
    expect(screen.getByRole('dialog', { name: 'Game over' })).toBeTruthy();
    keyOn(field(), ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('.arc-stats')!.textContent).toContain('30'); // full ammo again
  });

  it('Space on the result card plays again while the sidebar button is click-focused', () => {
    saveRun(lastCityFixture());
    render(<MissileDefenseGame />);
    const primary = sidebarPrimary();
    expect(primary.textContent).toBe('Resume');
    mouseClick(primary);
    act(() => void vi.advanceTimersByTime(500));
    const again = screen.getAllByRole('button', { name: 'Play again' });
    expect(again.length).toBeGreaterThan(0);
    keyOn(primary, ' ');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Enter confirms "Start over?" opened from a click-focused New game button', () => {
    const { unmount } = render(<MissileDefenseGame />);
    act(() => void fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Start/ })));
    tapField(150, 150);
    const fresh = button('New game');
    mouseClick(fresh);
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyOn(fresh, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    unmount();
    expect(saved()?.interceptors).toHaveLength(0);
    expect(saved()?.ammo).toEqual([10, 10, 10]);
  });

  it('R then Enter confirms the restart from the keyboard; Esc cancels', () => {
    render(<MissileDefenseGame />);
    act(() => key(' '));
    tapField(150, 150);
    keyActive('r');
    expect(screen.getByRole('dialog', { name: 'Start over?' })).toBeTruthy();
    keyActive('Escape');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    keyActive('r');
    keyActive('Enter');
    expect(screen.queryByRole('dialog', { name: 'Start over?' })).toBeNull();
    expect(document.querySelector('.arc-stats')!.textContent).toContain('30');
  });

  it('a sidebar button reached with the keyboard keeps Space', () => {
    render(<MissileDefenseGame />);
    const rules = button('Rules');
    act(() => rules.focus());
    keyOn(rules, ' ');
    expect(screen.getByRole('dialog', { name: 'Missile Defence' })).toBeTruthy();
  });
});
