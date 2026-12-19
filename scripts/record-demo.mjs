// Sits one real spoken exam and saves everything the demo video replays.
//
//   powershell -File scripts/make-test-voice.ps1 -Name demo-answer-1 -TextFile scripts/demo/answer-1.txt -Voice "Microsoft Zira Desktop"
//   powershell -File scripts/make-test-voice.ps1 -Name demo-answer-2 -TextFile scripts/demo/answer-2.txt -Voice "Microsoft Zira Desktop"
//   node --env-file=.env.local scripts/record-demo.mjs [--no-build]
//
// The video (see video/) is not a mock-up. This script takes the exam the way a
// browser would: it asks the backend for a one-minute token, streams each
// recorded answer to the transcriber at speaking speed, passes the words on as
// they arrive, hands the answer in and waits for the examiner. Whatever comes
// back is written to video/data/demo.json, and that file is never edited by
// hand. If the examiner marks it differently next time, the video changes too.
//
// It also asks for one exam written from the example notes (unless --no-build
// is given), for the part of the video about pasting your own notes.
//
// The file it writes holds no key, no token and no address of any service.
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { ConvexError } from "convex/values";
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const backend = process.env.VITE_CONVEX_URL;
if (!backend) {
  console.error("VITE_CONVEX_URL is not set. Add --env-file=.env.local after `node`.");
  process.exit(1);
}

const TOPIC = "vaccines";
const ANSWERS = 2;
const OUT = "video/data/demo.json";
/** Sound is sent a tenth of a second at a time, as the browser sends it. */
const FRAME_MS = 100;
/** How often the browser passes the words so far to the backend. */
const PUSH_MS = 450;
/** The browser keeps listening this long after "I'm done". */
const TAIL_MS = 300;

const withBuild = !process.argv.includes("--no-build");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const run = promisify(execFile);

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
        throw new Error("The recording must be 16,000 samples a second, 16-bit, one channel.");
      }
      return bytes.subarray(at + 8, Math.min(at + 8 + size, bytes.length));
    }
    at += 8 + size + (size % 2);
  }
  throw new Error("No sound was found in that WAV file.");
}

/** How loud each tenth of a second is, from 0 to 1. The video's meter follows it. */
function loudness(sound) {
  const samples = new Int16Array(sound.buffer, sound.byteOffset, Math.floor(sound.length / 2));
  const perFrame = (16000 * FRAME_MS) / 1000;
  const levels = [];
  for (let at = 0; at < samples.length; at += perFrame) {
    let peak = 0;
    for (let i = at; i < Math.min(at + perFrame, samples.length); i++) {
      peak = Math.max(peak, Math.abs(samples[i]));
    }
    levels.push(Math.round((peak / 32768) * 1000) / 1000);
  }
  return levels;
}

const api = anyApi;
const client = new ConvexHttpClient(backend);
const ownerKey = randomBytes(24).toString("hex");

/**
 * Says one recorded answer into the exam, the way the page does, and returns
 * what the transcriber heard and when.
 */
async function speak(sessionId, sound) {
  let stream;
  try {
    // The address carries the one-minute token, so it is never printed or saved.
    stream = await client.action(api.voice.mintToken, { sessionId, ownerKey });
  } catch (problem) {
    const reason = problem instanceof ConvexError ? problem.data : problem.message;
    throw new Error(`No token: ${reason}`);
  }

  const turns = new Map();
  const ordered = () => [...turns.entries()].sort((a, b) => a[0] - b[0]).map(([, turn]) => turn);
  const heard = () =>
    ordered()
      .map((turn) => turn.text.trim())
      .filter(Boolean)
      .join(" ");

  const socket = new WebSocket(stream.url);
  socket.binaryType = "arraybuffer";
  /** Every change to the words on screen, with the moment it arrived. */
  const partials = [];
  let startedAt = 0;
  let closing = false;
  let model = null;

  const finished = new Promise((resolve) => {
    socket.addEventListener("message", (event) => {
      if (typeof event.data !== "string") return;
      const message = JSON.parse(event.data);
      if (message.type === "Begin") {
        model = message.configuration?.model ?? null;
      } else if (message.type === "Turn" && typeof message.turn_order === "number") {
        const words = Array.isArray(message.words) ? message.words : [];
        turns.set(message.turn_order, {
          text: typeof message.transcript === "string" ? message.transcript : "",
          words: words
            .filter((word) => typeof word?.text === "string" && typeof word.start === "number")
            .map(({ text, start, end }) => ({ text, start, end })),
        });
        const text = heard();
        if (startedAt && text !== (partials[partials.length - 1]?.text ?? "")) {
          partials.push({ atMs: Date.now() - startedAt, text });
        }
      } else if (message.type === "Termination") {
        resolve("ended");
      } else if (message.type === "Error") {
        console.error(`  transcriber error ${message.error_code}: ${message.error}`);
      }
    });
    socket.addEventListener("close", (event) => {
      if (!closing) console.error(`  connection closed early, code ${event.code}`);
      resolve("closed");
    });
    socket.addEventListener("error", () => resolve("failed"));
  });

  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", () => reject(new Error("could not connect")), { once: true });
  });

  // While the answer is spoken, pass the words so far to the backend about
  // twice a second. This is what someone watching the exam's link would see.
  let pushed = null;
  const pusher = setInterval(() => {
    const text = heard();
    if (text === pushed) return;
    pushed = text;
    void client.mutation(api.live.push, { sessionId, ownerKey, text, speaking: true }).catch(() => {});
  }, PUSH_MS);

  startedAt = Date.now();
  const frameBytes = (16000 * 2 * FRAME_MS) / 1000;
  for (let at = 0, frame = 1; at < sound.length; at += frameBytes, frame += 1) {
    if (socket.readyState !== WebSocket.OPEN) break;
    socket.send(sound.slice(at, at + frameBytes));
    await sleep(Math.max(0, startedAt + frame * FRAME_MS - Date.now()));
  }
  await sleep(TAIL_MS);
  const durationMs = Date.now() - startedAt;

  // Asking politely makes the transcriber send its last words first.
  closing = true;
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "Terminate" }));
  await Promise.race([finished, sleep(6000)]);
  clearInterval(pusher);
  if (socket.readyState === WebSocket.OPEN) socket.close(1000);

  const text = heard();
  await client.mutation(api.live.push, { sessionId, ownerKey, text, speaking: false });
  return {
    text,
    words: ordered().flatMap((turn) => turn.words),
    durationMs,
    partials,
    transcriber: model,
  };
}

/** Waits until the examiner has finished with the answer just handed in. */
async function marked(sessionId) {
  const since = Date.now();
  let session = await client.query(api.sessions.get, { sessionId });
  while (session.status === "judging" && Date.now() - since < 120_000) {
    await sleep(500);
    session = await client.query(api.sessions.get, { sessionId });
  }
  return { session, tookMs: Date.now() - since };
}

function report(session) {
  const proven = session.concepts.filter((idea) => idea.status === "proven").length;
  console.log(`  score: ${proven} of ${session.concepts.length}, status: ${session.status}`);
  for (const idea of session.concepts) {
    console.log(`    ${idea.status.padEnd(9)} ${idea.label}${idea.quote ? `  <- "${idea.quote}"` : ""}`);
  }
  for (const flag of session.flags) console.log(`    MISTAKE   ${flag.label}  <- "${flag.quote}"`);
  console.log(`  quotes thrown out so far: ${session.rejectedQuotes}`);
  if (session.judgedBy) console.log(`  marked by: ${session.judgedBy}`);
  if (session.judgeError) console.log(`  the examiner said: ${session.judgeError}`);
}

// ---------------------------------------------------------------------------

console.log("services connected:", await client.query(api.health.check, {}));

const recordings = [];
for (let number = 1; number <= ANSWERS; number++) {
  const wav = `tmp/demo-answer-${number}.wav`;
  try {
    const sound = readWav(await readFile(wav));
    const spokenText = (await readFile(`scripts/demo/answer-${number}.txt`, "utf8")).trim();
    recordings.push({ sound, spokenText });
  } catch (problem) {
    console.error(`Could not use ${wav}: ${problem.message}`);
    console.error("Make the two recordings first. The commands are at the top of this file.");
    process.exit(1);
  }
}

const sessionId = await client.mutation(api.sessions.create, { exam: TOPIC, ownerKey });
const sessionPath = `/s/${sessionId}`;
console.log("exam started:", sessionPath);
const opening = await client.query(api.sessions.get, { sessionId });

const rounds = [];
let session = opening;
for (const [index, recording] of recordings.entries()) {
  if (session.status !== "answering") break;
  const question = session.question;
  console.log(`\nanswer ${index + 1}: speaking for ${(recording.sound.length / 32000).toFixed(1)}s`);

  const said = await speak(sessionId, recording.sound);
  console.log(`  heard: ${said.text}`);
  await client.mutation(api.sessions.submitAnswer, {
    sessionId,
    ownerKey,
    text: said.text,
    via: "voice",
    words: said.words.slice(0, 600),
    durationMs: said.durationMs,
  });
  const result = await marked(sessionId);
  session = result.session;
  console.log(`  examiner: finished after ${(result.tookMs / 1000).toFixed(1)}s`);
  report(session);

  rounds.push({
    round: index,
    question,
    spokenText: recording.spokenText,
    transcript: said.text,
    durationMs: said.durationMs,
    words: said.words,
    partials: said.partials,
    levels: loudness(recording.sound),
    transcriber: said.transcriber,
    markedAfterMs: result.tookMs,
    after: session,
  });
  if (session.status === "judging" || session.status === "stalled") {
    console.error("\nThe examiner did not finish. Nothing was saved. Try again in a few minutes.");
    process.exit(2);
  }
}

const final = await client.query(api.sessions.get, { sessionId });
const timings = await client.query(api.sessions.timings, { sessionId });
if (final.status !== "done") {
  console.log(`\nThe exam is still open after ${rounds.length} answers (status: ${final.status}).`);
}

// One exam written from the example notes, for the "paste your notes" scene.
let built = null;
if (withBuild) {
  console.log("\nasking for an exam written from the example notes");
  const source = await readFile("convex/lib/exampleNotes.ts", "utf8");
  const notes = /EXAMPLE_NOTES = `([\s\S]*?)`;/.exec(source)?.[1] ?? null;
  try {
    // The Convex command-line tool is run directly, with no shell in between.
    const { stdout } = await run(
      process.execPath,
      ["node_modules/convex/bin/main.js", "run", "probe:build"],
      { maxBuffer: 4_000_000 },
    );
    const sheet = JSON.parse(stdout.slice(stdout.indexOf("{")));
    built = { notes, sheet };
    const ideas = sheet.finished?.rubric?.concepts ?? [];
    console.log(`  written by ${sheet.model}: ${ideas.length} ideas`);
  } catch (problem) {
    console.error(`  that did not work: ${problem.message.split("\n")[0]}`);
  }
}

await mkdir("video/data", { recursive: true });
const saved = {
  recordedAt: new Date().toISOString(),
  topic: TOPIC,
  sessionPath,
  opening,
  rounds,
  final,
  timings,
  built,
};
const json = JSON.stringify(saved, null, 2);
// A last check that nothing secret is on its way into the file.
for (const secret of [ownerKey, "token=", "wss://"]) {
  if (json.includes(secret)) {
    console.error("Refusing to save: the recording contains something it should not.");
    process.exit(3);
  }
}
await writeFile(OUT, `${json}\n`);

const proven = final.concepts.filter((idea) => idea.status === "proven").length;
console.log(`\nsaved ${OUT}`);
console.log(`final score: ${proven} of ${final.concepts.length} in ${rounds.length} answers`);
console.log(`receipt: ${sessionPath}`);
