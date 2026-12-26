import { useEffect, useRef, useState } from 'react';
import { useLang, useDental, type ArcadeDemoProps } from '../arcade';
import { Board } from '../components/Board';
import { freeTiles, newPlay, remaining, select, type PlayState } from '../logic/play';
import { seededRng } from '../logic/rng';
import { matches } from '../logic/tiles';
import styles from '../MahjongGame.module.css';

export const DEMO_PAIR_MS = 700;
const DEMO_LAYOUT = 'bridge' as const;
const NONE: ReadonlySet<number> = new Set();
const noop = () => {};

/** A free pair, picked at random: no solver, so it may also paint itself into a corner (the demo then redeals). */
function pickPair(play: PlayState, rng: () => number): [number, number] | null {
  const free = freeTiles(play);
  const pairs: [number, number][] = [];
  for (let i = 0; i < free.length; i += 1) {
    for (let j = i + 1; j < free.length; j += 1) if (matches(free[i]!.face, free[j]!.face)) pairs.push([free[i]!.id, free[j]!.id]);
  }
  return pairs.length ? pairs[Math.floor(rng() * pairs.length)]! : null;
}

/**
 * Attract mode for the portal landing page: the bridge layout is dealt, then one free matching pair is taken
 * every 700 ms; when the board is cleared (or no pair is left) a fresh deal starts. No input, no stats, no
 * saves; frozen while `active` is false.
 */
export function MahjongDemo({ active = true }: ArcadeDemoProps) {
  const rngRef = useRef<() => number>();
  if (!rngRef.current) rngRef.current = seededRng((Date.now() ^ 0x6a4a) >>> 0);
  const [lang] = useLang();
  const [dental] = useDental();
  const [round, setRound] = useState(0);
  const [play, setPlay] = useState<PlayState>(() => newPlay(DEMO_LAYOUT, Math.floor((rngRef.current as () => number)() * 0x100000000)));
  const tiles = remaining(play);

  useEffect(() => {
    if (!active) return;
    const rng = rngRef.current as () => number;
    const id = window.setTimeout(() => {
      const pair = tiles.length > 0 ? pickPair(play, rng) : null;
      if (pair) {
        setPlay(select(select(play, pair[0]), pair[1]));
      } else {
        setRound((r) => r + 1);
        setPlay(newPlay(DEMO_LAYOUT, Math.floor(rng() * 0x100000000)));
      }
    }, DEMO_PAIR_MS);
    return () => window.clearTimeout(id);
  }, [active, play, tiles.length]);

  const free = new Set(freeTiles(play).map((t) => t.id));
  return (
    <div className={`arc-demo ${styles.demo}`} aria-hidden="true" data-round={round} data-layout={play.layoutId} data-tiles={tiles.length}>
      <Board
        layoutId={play.layoutId}
        tiles={tiles}
        free={free}
        selected={null}
        hint={NONE}
        showFree={false}
        cursor={null}
        focusTick={0}
        interactive={false}
        hidden={false}
        lang={lang}
        dental={dental}
        inert
        label=""
        describe={() => ''}
        onPick={noop}
      />
    </div>
  );
}

export default MahjongDemo;
