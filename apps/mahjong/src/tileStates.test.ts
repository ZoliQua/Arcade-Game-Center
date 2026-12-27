import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// The real stylesheet, applied in jsdom with plain class names (the cascade decides; keyframes are left out).
const css = readFileSync('src/MahjongGame.module.css', 'utf8');
let style: HTMLStyleElement;

beforeEach(() => {
  style = document.createElement('style');
  style.textContent = css.replace(/@keyframes\s+\w+\s*\{[\s\S]*?\n\}\n/g, '');
  document.head.append(style);
});
afterEach(() => {
  style.remove();
  document.body.innerHTML = '';
});

const tile = (attrs: string): { tile: HTMLButtonElement; face: HTMLElement } => {
  document.body.insertAdjacentHTML('beforeend', `<button class="tile" data-z="0" ${attrs}><span class="face"></span></button>`);
  const el = document.body.lastElementChild as HTMLButtonElement;
  return { tile: el, face: el.querySelector<HTMLElement>('.face')! };
};
const cs = (el: Element) => getComputedStyle(el);

// Review Focus: a hinted tile that is picked must change visibly; a focused tile always shows its ring.
describe('tile state styles', () => {
  it('a hint alone: dashed outline and the pulse', () => {
    const { tile: t, face } = tile('data-hint');
    expect(cs(face).outline).toMatch(/dashed/);
    expect(cs(t).animation).toMatch(/pulse/);
  });

  it('selected and hinted: solid selected outline and lift, no pulse', () => {
    const { tile: t, face } = tile('data-hint data-selected');
    expect(cs(face).outline).toMatch(/solid/);
    expect(cs(face).outline).not.toMatch(/dashed/);
    expect(cs(t).animation).not.toMatch(/pulse/);
    expect(cs(t).transform).toMatch(/translate\(-6%, -10%\)/);
    // The hint stays readable without colour: a dashed ring inside the face.
    expect(css).toMatch(/\.tile\[data-selected\]\[data-hint\] \.face::after \{[^}]*dashed/);
  });

  for (const attrs of ['', 'data-hint', 'data-selected', 'data-hint data-selected', 'data-outline']) {
    it(`keyboard focus shows its ring on a tile with [${attrs || 'no state'}]`, () => {
      const { tile: t } = tile(attrs);
      t.focus();
      expect(t.matches(':focus-visible')).toBe(true);
      expect(cs(t).outline).toMatch(/3px solid/);
    });
  }
});
