import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { FIELD_H, FIELD_W } from '../logic/constants';
import { drawField } from '../logic/draw';
import type { GameState } from '../logic/types';
import { useCanvasPalette } from '../hooks/useCanvasPalette';
import styles from '../MissileDefenseGame.module.css';

/** A touch aims this many logical units above the finger, so the finger does not hide the target. */
export const TOUCH_LIFT = 12;

export type FieldHandle = {
  /** Paint a frame now (the live loop calls this every animation frame). */
  draw: (state: GameState) => void;
};

type Props = {
  /** Painted whenever it changes (the live loop also paints through the handle). */
  state: GameState;
  /** Where prop-driven repaints read the frame from, so a lagging React snapshot never paints an older frame. */
  source: () => GameState;
  /** The keyboard cross-hair, or null before the keyboard has been used. */
  crosshair: () => { x: number; y: number } | null;
  label: string;
  /** Dental skin: bacteria, teeth, toothbrush bursts. */
  dental?: boolean;
  /** A press on the field, in logical units (touch already lifted by `TOUCH_LIFT`). */
  onFire?: (x: number, y: number) => void;
};

/**
 * The 320 × 400 logical field on a <canvas>. CSS sizes the canvas to its column; the backing store follows the
 * shown size × devicePixelRatio, so lines stay sharp on any screen.
 */
export const Field = forwardRef<FieldHandle, Props>(function Field({ state, source, crosshair, label, dental = false, onFire }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const palette = useCanvasPalette(dental);
  const paletteRef = useRef(palette);
  paletteRef.current = palette;
  const crosshairRef = useRef(crosshair);
  crosshairRef.current = crosshair;
  const sourceRef = useRef(source);
  sourceRef.current = source;

  const dentalRef = useRef(dental);
  dentalRef.current = dental;

  const paint = useCallback((s: GameState) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const scale = canvas.width / FIELD_W;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawField(ctx, s, paletteRef.current, { crosshair: crosshairRef.current(), dental: dentalRef.current });
  }, []);

  useImperativeHandle(ref, () => ({ draw: paint }), [paint]);

  useEffect(() => {
    paint(sourceRef.current());
  }, [state, palette, paint]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fit = () => {
      const cssWidth = canvas.getBoundingClientRect().width || FIELD_W;
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(FIELD_W, Math.round(cssWidth * dpr));
      if (canvas.width !== w) {
        canvas.width = w;
        canvas.height = Math.round((w * FIELD_H) / FIELD_W);
      }
      paint(sourceRef.current());
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [paint]);

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!onFire || e.button > 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * FIELD_W;
    const y = ((e.clientY - rect.top) / rect.height) * FIELD_H - (e.pointerType === 'touch' ? TOUCH_LIFT : 0);
    if (Number.isFinite(x) && Number.isFinite(y)) onFire(x, y);
  };

  return (
    <canvas
      ref={canvasRef}
      className={styles.canvas}
      width={FIELD_W}
      height={FIELD_H}
      role="img"
      aria-label={label}
      data-testid="md-field"
      onPointerDown={onPointerDown}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
});
