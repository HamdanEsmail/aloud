/**
 * The reel's one clock, and the trick that makes the app's own animations obey it.
 *
 * The scenes work everything out from the time (see lib.ts). But the real app
 * components they borrow, such as the tick that is drawn stroke by stroke,
 * animate with CSS, and CSS animations run on the wall clock. `scrub` takes
 * them off it: it pauses every animation on the page and sets each one to
 * where it should be at the reel's time. So a tick that started 200 ms ago in
 * the video is always 200 ms drawn, however long the frame took to photograph.
 */

let now = 0;
const listeners = new Set<() => void>();

export const clock = {
  get: (): number => now,
  set: (t: number): void => {
    now = t;
    listeners.forEach((listener) => listener());
  },
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** The reel time at which each animation was first seen. */
const born = new WeakMap<Animation, number>();

export function scrub(t: number): void {
  for (const animation of document.getAnimations()) {
    let start = born.get(animation);
    if (start === undefined || start > t) {
      start = t;
      born.set(animation, start);
    }
    if (animation.playState !== "paused") animation.pause();
    animation.currentTime = t - start;
  }
}
