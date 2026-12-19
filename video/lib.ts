/**
 * Small maths for the reel.
 *
 * Nothing in the reel runs on a timer. Every position, every fade and every
 * word on screen is worked out from one number: how many milliseconds into the
 * video we are. Ask for the same moment twice and you get the same picture,
 * which is what lets render.mjs photograph it one frame at a time.
 */

/** What every scene is handed: its own clock, starting at 0, and its length. */
export type SceneProps = { t: number; len: number };

export function clamp(value: number, low = 0, high = 1): number {
  return Math.min(high, Math.max(low, value));
}

/** How far through a move we are, from 0 (not started) to 1 (finished). */
export function prog(t: number, at: number, dur: number): number {
  return clamp((t - at) / dur);
}

export function mix(from: number, to: number, p: number): number {
  return from + (to - from) * p;
}

export const ease = {
  /** Fast, then settling. For things arriving. */
  out: (p: number) => 1 - (1 - p) ** 3,
  /** Slow, then fast. For things leaving. */
  in: (p: number) => p ** 3,
  inOut: (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
  /** Overshoots a little and comes back, like a card dropped on a desk. */
  back: (p: number) => 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2,
};

/** 0 before `at`, easing up to 1 over `dur`. */
export function arrive(t: number, at: number, dur = 650): number {
  return ease.out(prog(t, at, dur));
}

/** 0 before `at`, easing up to 1 over `dur`, slow at first. */
export function depart(t: number, at: number, dur = 450): number {
  return ease.in(prog(t, at, dur));
}

/** A pen moving left to right: hides everything to the right of where it has got to. */
export function inked(t: number, at: number, dur: number): string {
  const left = (1 - prog(t, at, dur)) * 100;
  return `inset(-40% ${left}% -40% -10%)`;
}

/** Seconds as a clock: 7 becomes "0:07". */
export function clockFace(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
