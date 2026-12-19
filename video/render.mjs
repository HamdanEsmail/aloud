// Turns the reel page into a video file.
//
//   cd video
//   npm install            (once: the browser driver and the video encoder)
//   node render.mjs                       the whole video, to video/out/aloud-demo.mp4
//   node render.mjs --still=5000,31500    single pictures, to video/out/stills/
//   node render.mjs --from=20000 --to=30000   only part of it
//
// How it works: it starts the project's own dev server, opens the reel page
// (video/index.html) in a browser with no window, and then, thirty times for
// every second of video, tells the page what time it is and takes a picture.
// The page works everything out from that time alone, so each picture is exact
// however long it took to take. The pictures are fed straight into ffmpeg,
// which packs them into an MP4. The captions are also written out as .srt and
// .vtt files, for players that show their own subtitles.
//
// It uses a browser that is already installed (Edge or Chrome) and downloads
// none. Set REEL_BROWSER to the path of another one if you need to.
import ffmpegPath from "ffmpeg-static";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";
import { createServer } from "vite";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const outDir = path.join(here, "out");

const option = (name) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const stills = option("still")?.split(",").map(Number);
const name = option("name") ?? "aloud-demo";
const lossless = process.argv.includes("--png");

const BROWSERS = [
  process.env.REEL_BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const browserPath = BROWSERS.find((candidate) => existsSync(candidate));
if (!browserPath) {
  console.error("No browser found. Set REEL_BROWSER to the path of Chrome or Edge.");
  process.exit(1);
}

/** 61234 milliseconds as 00:01:01,234 (or with a full stop, for .vtt). */
function stamp(ms, separator) {
  const pad = (value, width = 2) => String(Math.floor(value)).padStart(width, "0");
  return `${pad(ms / 3_600_000)}:${pad((ms / 60_000) % 60)}:${pad((ms / 1000) % 60)}${separator}${pad(ms % 1000, 3)}`;
}

// The server does not watch the files: the page must not reload itself halfway
// through a render because something in the project was saved.
const server = await createServer({
  root,
  logLevel: "warn",
  server: { port: 5199, watch: null, hmr: false },
});
await server.listen();
const address = server.resolvedUrls?.local[0];
let browser;
let failed = false;

try {
  browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: true,
    defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
    args: ["--hide-scrollbars", "--force-device-scale-factor=1", "--force-color-profile=srgb"],
  });
  const page = await browser.newPage();
  page.on("pageerror", (problem) => console.error("page error:", problem.message));
  await page.goto(`${address}video/index.html?capture=1`, { waitUntil: "load" });
  await page.waitForFunction("window.__reel && window.__reel.ready === true", { timeout: 120_000 });

  const reel = await page.evaluate(() => {
    const { duration, fps, captions } = window.__reel;
    return { duration, fps, captions };
  });
  await mkdir(outDir, { recursive: true });
  console.log(`reel: ${(reel.duration / 1000).toFixed(1)} seconds at ${reel.fps} frames a second`);

  if (stills) {
    await mkdir(path.join(outDir, "stills"), { recursive: true });
    for (const ms of stills) {
      await page.evaluate((time) => window.__reel.jump(time), ms);
      const file = path.join(outDir, "stills", `at-${String(ms).padStart(6, "0")}.jpg`);
      await page.screenshot({ path: file, type: "jpeg", quality: 88 });
      console.log(`  wrote ${path.relative(root, file)}`);
    }
  } else {
    const from = Number(option("from") ?? 0);
    const to = Math.min(Number(option("to") ?? reel.duration), reel.duration);
    const firstFrame = Math.round((from / 1000) * reel.fps);
    const lastFrame = Math.round((to / 1000) * reel.fps);
    const video = path.join(outDir, `${name}.mp4`);

    // The pictures arrive as full-range JPEG (or PNG). The filter converts them
    // to the colour format video players expect, so the paper stays cream.
    const colour = lossless
      ? "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
      : "scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p";
    const encoder = spawn(
      ffmpegPath,
      [
        "-y", "-loglevel", "error",
        "-f", "image2pipe", "-framerate", String(reel.fps), "-c:v", lossless ? "png" : "mjpeg", "-i", "pipe:0",
        "-vf", colour,
        "-c:v", "libx264", "-preset", "slow", "-crf", "17",
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
        "-movflags", "+faststart", "-an",
        video,
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const encoded = once(encoder, "close");

    if (firstFrame > 0) await page.evaluate((time) => window.__reel.jump(time), from);
    const began = Date.now();
    for (let frame = firstFrame; frame < lastFrame; frame++) {
      await page.evaluate((time) => window.__reel.seek(time), (frame * 1000) / reel.fps);
      const picture = await page.screenshot(
        lossless ? { type: "png" } : { type: "jpeg", quality: 96 },
      );
      if (!encoder.stdin.write(picture)) await once(encoder.stdin, "drain");
      const done = frame - firstFrame + 1;
      if (done % 150 === 0) {
        const rate = done / ((Date.now() - began) / 1000);
        const left = Math.round((lastFrame - frame) / rate);
        console.log(`  ${done} of ${lastFrame - firstFrame} frames, about ${left}s to go`);
      }
    }
    encoder.stdin.end();
    const [code] = await encoded;
    if (code !== 0) throw new Error(`the encoder stopped with code ${code}`);
    console.log(`wrote ${path.relative(root, video)}`);

    // The captions, for players that draw their own. Stars mark highlighted words.
    const lines = reel.captions
      .filter((caption) => caption.to > from && caption.from < to)
      .map((caption) => ({ ...caption, text: caption.text.replaceAll("*", "") }));
    const srt = lines
      .map(
        (caption, index) =>
          `${index + 1}\n${stamp(caption.from - from, ",")} --> ${stamp(caption.to - from, ",")}\n${caption.text}\n`,
      )
      .join("\n");
    const vtt =
      "WEBVTT\n\n" +
      lines
        .map(
          (caption) =>
            `${stamp(caption.from - from, ".")} --> ${stamp(caption.to - from, ".")}\n${caption.text}\n`,
        )
        .join("\n");
    await writeFile(path.join(outDir, `${name}.srt`), srt);
    await writeFile(path.join(outDir, `${name}.vtt`), vtt);
    console.log(`wrote ${name}.srt and ${name}.vtt (${lines.length} captions)`);
  }
} catch (problem) {
  failed = true;
  console.error(problem);
} finally {
  await browser?.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
