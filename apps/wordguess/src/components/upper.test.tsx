import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { applyLang } from '../arcade';
import { GuessGrid } from './GuessGrid';
import { Keyboard } from './Keyboard';

afterEach(() => applyLang('en', { silent: true }));

const noop = () => undefined;

describe('German ß in the tiles and on the keys', () => {
  it('shows ẞ (not SS) on a tile and in its label', () => {
    applyLang('de', { silent: true });
    const guess = ['f', 'l', 'e', 'i', 'ß'];
    const answer = ['g', 'r', 'o', 'ß', 'e'];
    render(<GuessGrid round={{ answer, guesses: [guess], marks: [['absent', 'absent', 'elsewhere', 'absent', 'elsewhere']], current: ['ß'] }} shakeTick={0} />);
    const cells = screen.getAllByRole('gridcell');
    expect(cells[4]!.firstChild?.textContent).toBe('ẞ');
    expect(cells[4]!.getAttribute('aria-label')).toContain('ẞ');
    expect(cells[5]!.firstChild?.textContent).toBe('ẞ');
    expect(cells[5]!.getAttribute('aria-label')).toContain('ẞ');
    expect(document.body.textContent).not.toContain('SS');
  });

  it('labels the ß key ẞ', () => {
    applyLang('de', { silent: true });
    const { container } = render(<Keyboard lang="de" marks={new Map([['ß', 'absent']])} onUnit={noop} onEnter={noop} onBackspace={noop} />);
    const key = Array.from(container.querySelectorAll('button')).find((b) => b.getAttribute('aria-label')?.startsWith('ẞ'));
    expect(key, 'a key labelled ẞ').toBeDefined();
    expect(key!.textContent).toContain('ẞ');
    expect(container.textContent).not.toContain('SS');
  });
});
