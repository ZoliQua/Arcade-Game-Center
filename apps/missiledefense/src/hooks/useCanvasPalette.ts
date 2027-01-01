import { useEffect, useState } from 'react';
import { readPalette, type Palette } from '../components/render';

/** Canvas colours for the current theme and dental mode, re-read whenever the shared theme flips (`data-theme` on <html>). */
export function useCanvasPalette(dental: boolean): Palette {
  const [palette, setPalette] = useState<Palette>(() => readPalette(dental));
  useEffect(() => {
    const update = () => setPalette(readPalette(dental));
    update();
    if (typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, [dental]);
  return palette;
}
