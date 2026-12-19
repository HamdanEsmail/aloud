import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "@fontsource-variable/caveat/wght.css";
import "@fontsource-variable/instrument-sans/wght.css";
import "../src/index.css";
import "./reel.css";
import { clock, scrub } from "./clock";
import { Player } from "./Reel";
import { CAPTIONS, DURATION, FPS, HEIGHT, WIDTH } from "./timeline";

/**
 * The reel page.
 *
 *   /video/            plays the video in the browser, in a loop
 *   /video/?t=31500    shows one moment, 31.5 seconds in
 *   /video/?capture=1  waits to be told the time (this is what render.mjs opens)
 *
 * In every case the picture is set the same way, by `seek`: tell React the
 * time, then put the page's CSS animations at that time too.
 */

function seek(t: number): void {
  flushSync(() => clock.set(t));
  scrub(t);
}

/**
 * Jumps to a moment by walking up to it, so that anything that started a few
 * seconds earlier (a tick being drawn, a highlighter stroke) is as far along
 * as it would be.
 */
function jump(t: number): void {
  for (let step = Math.max(0, t - 8000); step < t; step += 1000 / FPS) seek(step);
  seek(t);
}

const reel = {
  ready: false,
  duration: DURATION,
  fps: FPS,
  width: WIDTH,
  height: HEIGHT,
  captions: CAPTIONS,
  seek,
  jump,
};
(window as unknown as { __reel: typeof reel }).__reel = reel;

function fit(): void {
  const scale = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
  document.documentElement.style.setProperty("--fit", String(Math.min(1, scale)));
}

async function start(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  fit();
  window.addEventListener("resize", fit);
  createRoot(document.getElementById("reel")!).render(<Player />);

  // The typefaces have to be in before the first frame, or it is drawn in a stand-in.
  await Promise.all(
    [
      '900 80px "Fraunces Variable"',
      '700 40px "Caveat Variable"',
      '600 40px "Instrument Sans Variable"',
      '400 20px "Courier Prime"',
      '700 20px "Courier Prime"',
    ].map((font) => document.fonts.load(font)),
  );
  await document.fonts.ready;

  if (params.has("capture")) {
    seek(0);
  } else if (params.has("t")) {
    jump(Number(params.get("t")) || 0);
  } else {
    const began = performance.now();
    const tick = () => {
      seek((performance.now() - began) % DURATION);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  reel.ready = true;
}

void start();
