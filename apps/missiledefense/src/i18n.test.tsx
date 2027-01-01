import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyDental, applyLang, gameName, LANGS } from './arcade';
import { MESSAGES } from './i18n';
import { MissileDefenseGame } from './MissileDefenseGame';
import { cardClick, installGameEnv, key, restoreGameEnv, saved, saveRun, tapField } from './test/gameEnv';
import { newRun } from './logic/waves';

beforeEach(() => {
  localStorage.clear();
  applyDental(false, { silent: true });
  applyLang('en', { silent: true });
  installGameEnv();
});
afterEach(() => {
  act(() => applyLang('en'));
  restoreGameEnv();
});

/** Keys whose value may legitimately read the same in English. */
const SAME_AS_EN = new Set<string>(['bonusTotal', 'keyPause']);

describe('Missile defence i18n', () => {
  it('has every key in en, hu and de with a non-empty value', () => {
    const keys = Object.keys(MESSAGES.en).sort();
    expect(keys.length).toBeGreaterThan(55);
    for (const lang of LANGS) {
      expect(Object.keys(MESSAGES[lang]).sort()).toEqual(keys);
      for (const k of keys) expect((MESSAGES[lang] as Record<string, string>)[k]!.trim()).not.toBe('');
    }
  });

  it('leaves no English text in hu and de, and keeps every placeholder', () => {
    const en = MESSAGES.en as Record<string, string>;
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const lang of ['hu', 'de'] as const) {
      const m = MESSAGES[lang] as Record<string, string>;
      for (const k of Object.keys(en)) {
        if (!SAME_AS_EN.has(k)) expect(m[k], `${lang}.${k}`).not.toBe(en[k]);
        expect(vars(m[k]!), `${lang}.${k} placeholders`).toBe(vars(en[k]!));
      }
    }
  });

  it('uses the agreed names', () => {
    expect(gameName('missiledefense', 'en')).toBe('Missile Defence');
    expect(gameName('missiledefense', 'hu')).toBe('Rakétavédelem');
    expect(gameName('missiledefense', 'de')).toBe('Raketenabwehr');
  });

  it('never uses the name of a commercial game', () => {
    const banned = new RegExp(['missile ' + 'command'].join('|'), 'i');
    for (const lang of LANGS) {
      for (const v of Object.values(MESSAGES[lang]) as string[]) expect(v).not.toMatch(banned);
    }
  });

  it('keeps the stat labels short enough for the 375 px phone strip', () => {
    for (const lang of LANGS) {
      for (const k of ['statWave', 'statCities', 'statAmmo'] as const) {
        expect(MESSAGES[lang][k].length, `${lang}.${k}`).toBeLessThanOrEqual(9);
      }
    }
  });

  it('renders the German start card, stats and settings', () => {
    applyLang('de', { silent: true });
    render(<MissileDefenseGame />);
    expect(screen.getByRole('dialog', { name: 'Raketenabwehr' })).toBeTruthy();
    for (const label of ['Punkte', 'Welle', 'Städte', 'Munition']) expect(document.body.textContent).toContain(label);
    expect(screen.getByRole('checkbox', { name: /Zahnmodus/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Regeln/ })).toBeTruthy();
  });

  it('renders the Hungarian start card, stats and settings', () => {
    applyLang('hu', { silent: true });
    render(<MissileDefenseGame />);
    expect(screen.getByRole('dialog', { name: 'Rakétavédelem' })).toBeTruthy();
    for (const label of ['Pont', 'Hullám', 'Város', 'Lőszer']) expect(document.body.textContent).toContain(label);
    expect(screen.getByRole('checkbox', { name: /Fogas mód/ })).toBeTruthy();
  });

  it('switching language mid-run keeps the run, the clock and the pause', () => {
    saveRun(newRun(5), 20);
    const { unmount } = render(<MissileDefenseGame />);
    cardClick('Resume');
    tapField(150, 200);
    act(() => key('p'));
    expect(screen.getByRole('dialog', { name: 'Paused' })).toBeTruthy();
    act(() => applyLang('hu'));
    expect(screen.getByRole('dialog', { name: 'Szünet' })).toBeTruthy();
    expect(document.body.textContent).toContain('Hullám');
    act(() => applyLang('de'));
    expect(screen.getByRole('dialog', { name: 'Pausiert' })).toBeTruthy();
    unmount();
    expect(saved()?.interceptors).toHaveLength(1);
    expect(saved()?.ammo).toEqual([10, 9, 10]);
  });
});
