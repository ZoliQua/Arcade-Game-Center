import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newRun } from '../logic/waves';
import { field, installGameEnv, restoreGameEnv } from '../test/gameEnv';
import { Field, TOUCH_LIFT } from './Field';

beforeEach(() => installGameEnv());
afterEach(() => restoreGameEnv());

function setup() {
  const s = newRun(1);
  const onFire = vi.fn();
  render(<Field state={s} source={() => s} crosshair={() => null} label="Play field" onFire={onFire} />);
  return onFire;
}
const press = (x: number, y: number, pointerType: string) =>
  act(() => void fireEvent.pointerDown(field(), { clientX: x, clientY: y, pointerType, button: 0 }));

describe('<Field />', () => {
  it('maps a press through the CSS scaling of the canvas (shown at 2×)', () => {
    const onFire = setup();
    press(300, 500, 'mouse');
    expect(onFire).toHaveBeenCalledWith(150, 250);
  });

  it('a touch aims 12 units above the finger', () => {
    const onFire = setup();
    press(300, 500, 'touch');
    expect(TOUCH_LIFT).toBe(12);
    expect(onFire).toHaveBeenCalledWith(150, 250 - TOUCH_LIFT);
  });

  it('ignores a secondary button', () => {
    const onFire = setup();
    act(() => void fireEvent.pointerDown(field(), { clientX: 10, clientY: 10, pointerType: 'mouse', button: 2 }));
    expect(onFire).not.toHaveBeenCalled();
  });

  it('sizes its backing store from the shown width', () => {
    setup();
    expect(field().width).toBe(640);
    expect(field().height).toBe(800);
  });
});
