// Tests speech-to-text against the real service, without a microphone.
//
//   powershell -File scripts/make-test-voice.ps1
//   node --env-file=.env.local scripts/speech-probe.mjs [--judge] [tmp/test-voice.wav]
//
// It plays a recording down the same path the browser uses: the backend makes
// a one-minute token, this script opens the connection to AssemblyAI with it,
// sends the sound at normal speaking speed and prints the words that come back.
//
// With --judge it then hands those words in as a spoken answer, so the whole
// loop runs once: speech, text, the examiner's verdicts.
//
// With --burst=1.5 the first second and a half is sent all at once. A browser
// does the same: it is already recording while the connection is still
// opening, and sends what it has saved up the moment the connection is ready.
//
// With --repeat=5 the recording is played five times in a row. That makes an
// answer of about two minutes, which checks that a long answer is not cut off
// when the one-minute token runs out part of the way through.
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { ConvexError } from "convex/values";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";

const backend = process.env.VITE_CONVEX_URL;
if (!backend) {
  console.error("VITE_CONVEX_URL is not set. Add --env-file=.env.local after `node`.");
  process.exit(1);
}

const args = process.argv.slice(2);
const judge = args.includes("--judge");
const file = args.find((arg) => !arg.startsWith("--")) ?? "tmp/test-voice.wav";
const burstSeconds = Number(args.find((arg) => arg.startsWith("--burst="))?.split("=")[1] ?? 0);
const repeat = Math.max(
  1,
  Math.round(Number(args.find((arg) => arg.startsWith("--repeat="))?.split("=")[1] ?? 1)),
);

const FRAME_MS = 100;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const plainWords = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Finds the sound inside a WAV file and checks it is in the expected format. */
function readWav(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at) => String.fromCharCode(...bytes.subarray(at, at + 4));
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new Error("That is not a WAV file.");

  let format = null;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const size = view.getUint32(at + 4, true);
    if (tag(at) === "fmt ") {
      format = {
        encoding: view.getUint16(at + 8, true),
        channels: view.getUint16(at + 10, true),
        rate: view.getUint32(at + 12, true),
        bits: view.getUint16(at + 22, true),
      };
    } else if (tag(at) === "data") {
      if (!format) break;
      const { encoding, channels, rate, bits } = format;
      if (encoding !== 1 || channels !== 1 || rate !== 16000 || bits !== 16) {
        throw new Error(
          `The recording must be 16,000 samples a second, 16-bit, one channel. ` +
            `This one is ${rate} samples a second, ${bits}-bit, ${channels} channel(s).`,
        );
      }
      return bytes.subarray(at + 8, Math.min(at + 8 + size, bytes.length));
    }
    at += 8 + size + (size % 2);
  }
  throw new Error("No sound was found in that WAV file.");
}

let sound;
try {
  sound = readWav(await readFile(file));
} catch (problem) {
  console.error(`Could not use ${file}: ${problem.message}`);
  console.error("Make a test recording first: powershell -File scripts/make-test-voice.ps1");
  process.exit(1);
}
const expected = await readFile(file.replace(/\.wav$/i, ".txt"), "utf8").catch(() => "");
if (repeat > 1) sound = Buffer.concat(Array.from({ length: repeat }, () => sound));
const seconds = sound.length / 32000;
console.log(
  `recording: ${file}, ${seconds.toFixed(1)} seconds` +
    (repeat > 1 ? ` (played ${repeat} times in a row)` : ""),
);

const api = anyApi;
const client = new ConvexHttpClient(backend);
const ownerKey = randomBytes(24).toString("hex");
const sessionId = await client.mutation(api.sessions.create, { topic: "vaccines", ownerKey });

let stream;
try {
  // The address carries the one-minute token, so it is never printed.
  stream = await client.action(api.voice.mintToken, { sessionId, ownerKey });
} catch (problem) {
  const reason = problem instanceof ConvexError ? problem.data : problem.message;
  console.error(`\nNo token: ${reason}`);
  process.exit(2);
}
console.log("token: received from the backend");

const turns = new Map();
const heard = () =>
  [...turns.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, turn]) => turn.text.trim())
    .filter(Boolean)
    .join(" ");

const socket = new WebSocket(stream.url);
socket.binaryType = "arraybuffer";
const startedAt = Date.now();
let firstWordsAt = null;
let closing = false;

const finished = new Promise((resolve) => {
  socket.addEventListener("message", (event) => {
    if (typeof event.data !== "string") return;
    const message = JSON.parse(event.data);
    if (message.type === "Begin") {
      console.log(`connected: model ${message.configuration?.model ?? "(not stated)"}`);
    } else if (message.type === "Turn") {
      if (firstWordsAt === null && message.transcript) firstWordsAt = Date.now();
      const words = Array.isArray(message.words) ? message.words : [];
      turns.set(message.turn_order, {
        text: message.transcript ?? "",
        words: words.map(({ text, start, end }) => ({ text, start, end })),
      });
      if (message.end_of_turn) {
        const kind = message.turn_is_formatted ? "final" : "end";
        const at = Math.round((Date.now() - startedAt) / 1000);
        console.log(`  turn ${message.turn_order} (${kind}, at ${at}s): ${message.transcript}`);
      }
    } else if (message.type === "Termination") {
      console.log(
        `closed by the service: ${message.audio_duration_seconds}s of audio, ` +
          `${message.session_duration_seconds}s connected`,
      );
      resolve("ended");
    } else if (message.type === "Error") {
      console.error(`service error ${message.error_code}: ${message.error}`);
    }
  });
  socket.addEventListener("close", (event) => {
    if (!closing) console.error(`connection closed early, code ${event.code} ${event.reason}`);
    resolve("closed");
  });
  socket.addEventListener("error", () => resolve("failed"));
});

await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", () => reject(new Error("could not connect")), { once: true });
  socket.addEventListener("close", () => reject(new Error("closed before opening")), {
    once: true,
  });
}).catch((problem) => {
  console.error(`\nThe connection to the transcriber failed: ${problem.message}`);
  process.exit(3);
});

// Send the sound a tenth of a second at a time, at the speed it was spoken.
const frameBytes = (16000 * 2 * FRAME_MS) / 1000;
const burstFrames = Math.round((burstSeconds * 1000) / FRAME_MS);
if (burstFrames > 0) console.log(`sending the first ${burstSeconds}s at once, as a browser would`);
let pacedFrames = 0;
let pacedSince = Date.now();
for (let at = 0, frame = 0; at < sound.length; at += frameBytes, frame += 1) {
  if (socket.readyState !== WebSocket.OPEN) break;
  socket.send(sound.slice(at, at + frameBytes));
  if (frame < burstFrames) {
    pacedSince = Date.now();
    continue;
  }
  pacedFrames += 1;
  await sleep(Math.max(0, pacedSince + pacedFrames * FRAME_MS - Date.now()));
}

closing = true;
if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "Terminate" }));
await Promise.race([finished, sleep(10_000)]);
if (socket.readyState === WebSocket.OPEN) socket.close(1000);

const text = heard();
console.log(`\nheard: ${text || "(nothing)"}`);
if (firstWordsAt !== null) {
  console.log(`first words after ${((firstWordsAt - startedAt) / 1000).toFixed(1)}s`);
}

let ok = plainWords(text).length >= 5;
if (expected) {
  const said = plainWords(expected);
  const got = new Set(plainWords(text));
  const found = said.filter((word) => got.has(word)).length;
  const share = said.length === 0 ? 0 : found / said.length;
  console.log(`words recognised: ${found} of ${said.length} (${Math.round(share * 100)}%)`);
  ok = ok && share >= 0.8;
  if (repeat > 1) {
    // Every play has to come back, not only the first one.
    const total = plainWords(text).length;
    const wanted = said.length * repeat;
    console.log(`words across all ${repeat} plays: ${total} of ${wanted}`);
    ok = ok && total >= 0.8 * wanted;
  }
}
console.log(ok ? "RESULT: speech-to-text works" : "RESULT: speech-to-text did NOT work");
if (!ok) process.exit(4);

if (judge) {
  const words = [...turns.entries()]
    .sort((a, b) => a[0] - b[0])
    .flatMap(([, turn]) => turn.words)
    .slice(0, 600);
  await client.mutation(api.sessions.submitAnswer, {
    sessionId,
    ownerKey,
    text,
    via: "voice",
    words,
    durationMs: Math.round(seconds * 1000),
  });
  let session = await client.query(api.sessions.get, { sessionId });
  const waitingSince = Date.now();
  while (session.status === "judging" && Date.now() - waitingSince < 90_000) {
    await sleep(1000);
    session = await client.query(api.sessions.get, { sessionId });
  }
  console.log(`\nexaminer: ${session.status} after ${Math.round((Date.now() - waitingSince) / 1000)}s`);
  if (session.judgeError) console.log("examiner said:", session.judgeError);
  if (session.judgedBy) console.log("judged by:", session.judgedBy);
  for (const idea of session.concepts) {
    console.log(`  ${idea.status.padEnd(9)} ${idea.label}${idea.quote ? `  <- "${idea.quote}"` : ""}`);
  }
  console.log("quotes thrown out:", session.rejectedQuotes);
  console.log("watch or share it at:", `/s/${sessionId}`);
}
