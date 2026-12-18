import { useCallback, useEffect, useRef, useState } from "react";
import { calmFrames, lengthOf, type Frame } from "./playback";

/**
 * Runs a list of frames against the clock. `frame` is null when nothing is
 * playing, which callers treat as "show the finished exam".
 *
 * Someone who has asked their device for less motion gets the calm version:
 * each answer appears whole and its marks appear together.
 */
export function usePlayback(frames: Frame[]): {
  frame: Frame | null;
  playing: boolean;
  play: () => void;
  stop: () => void;
} {
  const [frame, setFrame] = useState<Frame | null>(null);
  const timer = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (timer.current !== null) window.cancelAnimationFrame(timer.current);
    timer.current = null;
    setFrame(null);
  }, []);

  const play = useCallback(() => {
    if (frames.length === 0) return;
    if (timer.current !== null) window.cancelAnimationFrame(timer.current);

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const steps = calm ? calmFrames(frames) : frames;
    const end = lengthOf(steps);
    const began = performance.now();
    let current = 0;
    setFrame(steps[0]);

    const tick = (now: number) => {
      const elapsed = now - began;
      let next = current;
      while (next + 1 < steps.length && steps[next + 1].at <= elapsed) next++;
      if (next !== current) {
        current = next;
        setFrame(steps[next]);
      }
      if (elapsed >= end) {
        timer.current = null;
        setFrame(null);
        return;
      }
      timer.current = window.requestAnimationFrame(tick);
    };
    timer.current = window.requestAnimationFrame(tick);
  }, [frames]);

  // Leaving the page stops the clock.
  useEffect(
    () => () => {
      if (timer.current !== null) window.cancelAnimationFrame(timer.current);
    },
    [],
  );

  return { frame, playing: frame !== null, play, stop };
}
