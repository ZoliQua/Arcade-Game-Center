import { vi } from 'vitest';

/** Makes `(pointer: coarse)` match (or not) in jsdom; call before rendering. */
export function setCoarsePointer(coarse: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: coarse && query.includes('coarse'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: globalThis.matchMedia });
}

// jsdom has no PointerEvent: without it fireEvent drops clientX/clientY/pointerId. A shared polyfill installed
// earlier (the arcade's kit setup) may lack isPrimary, which the board needs: replace that one too.
if (typeof window.PointerEvent === 'undefined' || !('isPrimary' in new window.PointerEvent('pointerdown'))) {
  class PointerEventPolyfill extends MouseEvent {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;
    constructor(type: string, init: MouseEventInit & { pointerId?: number; pointerType?: string; isPrimary?: boolean } = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? 'mouse';
      // A mouse is always the primary pointer; tests mark extra fingers with isPrimary: false.
      this.isPrimary = init.isPrimary ?? true;
    }
  }
  Object.defineProperty(window, 'PointerEvent', { configurable: true, value: PointerEventPolyfill });
  Object.defineProperty(globalThis, 'PointerEvent', { configurable: true, value: PointerEventPolyfill });
}
