import { readFileSync } from 'node:fs';
import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDental, applyLang } from './arcade';
import { NonogramGame } from './NonogramGame';
import { DENTAL_PICTURES } from './pictures/dental';
import { NORMAL_PICTURES } from './pictures/normal';
import { cell, key, tap } from './test/ui';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  vi.useFakeTimers();
});
afterEach(() => {
  applyDental(false, { silent: true });
  vi.useRealTimers();
});

const css = () => readFileSync('src/NonogramGame.module.css', 'utf8');

describe('dental mode', () => {
  it('lists only dental pictures in the picker, in every size group', () => {
    applyDental(true);
    render(<NonogramGame />);
    for (const size of [10, 15, 20] as const) {
      const names = within(screen.getByRole('group', { name: `${size} × ${size}` }))
        .getAllByRole('button')
        .map((b) => b.textContent ?? '');
      const dental = DENTAL_PICTURES.filter((p) => p.size === size);
      const normal = NORMAL_PICTURES.filter((p) => p.size === size);
      expect(names).toHaveLength(dental.length);
      for (const p of dental) expect(names.some((n) => n.startsWith(p.names.en))).toBe(true);
      for (const p of normal) expect(names.some((n) => n === p.names.en)).toBe(false);
    }
  });

  it('marks the board and keeps the filled cell a solid block distinct from a cross', () => {
    applyDental(true);
    const { container } = render(<NonogramGame />);
    act(() => key(' '));
    expect(container.querySelector('[role="grid"]')!.getAttribute('data-dental')).toBe('on');
    act(() => tap(cell(container, 5)));
    act(() => tap(cell(container, 6), { button: 2 }));
    // Same marks as ever: the palette is presentation only.
    expect(cell(container, 5).dataset.mark).toBe('1');
    expect(cell(container, 6).dataset.mark).toBe('2');
    expect(cell(container, 5).querySelector('[aria-hidden]')!.textContent).toBe('');
    expect(cell(container, 6).textContent).toBe('✕');
  });

  it('draws a filled cell in tooth tones with an outline (a shape cue), never as a bare colour swatch', () => {
    const sheet = css();
    const rule = sheet.match(/\.board\[data-dental='on'\] \.fill\s*\{[^}]*\}/)?.[0] ?? '';
    expect(rule).toMatch(/background/);
    expect(rule).toMatch(/(border|box-shadow|outline)/);
    // The clue numbers keep the full ink: the dental palette does not tint them.
    expect(sheet).not.toMatch(/\.board\[data-dental='on'\] \.clueNum\s*\{[^}]*opacity/);
  });

  it('follows the dental toggle without touching the marks', () => {
    const { container } = render(<NonogramGame />);
    act(() => key(' '));
    act(() => tap(cell(container, 12)));
    expect(container.querySelector('[role="grid"]')!.getAttribute('data-dental')).toBeNull();
    act(() => applyDental(true));
    expect(container.querySelector('[role="grid"]')!.getAttribute('data-dental')).toBe('on');
    expect(cell(container, 12).dataset.mark).toBe('1');
    act(() => applyDental(false));
    expect(container.querySelector('[role="grid"]')!.getAttribute('data-dental')).toBeNull();
  });
});
