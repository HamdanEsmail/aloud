// A quick end-to-end check against your real Convex backend.
//
//   node --env-file=.env.local scripts/smoke.mjs [--live] [topic] ["an answer to judge"]
//
// It starts a session, sends live caption text, hands in a typed answer and
// waits for the examiner. Nothing here needs a browser or a microphone.
//
// With --live it prints the session link, waits, then "speaks" the answer a few
// words at a time. Open the link in a browser first and you can watch a session
// the way a spectator would.
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { randomBytes } from "node:crypto";

const url = process.env.VITE_CONVEX_URL;
if (!url) {
  console.error("VITE_CONVEX_URL is not set. Run: node --env-file=.env.local scripts/smoke.mjs");
  process.exit(1);
}

const args = process.argv.slice(2);
const live = args.includes("--live");
const [topicArg, answerArg] = args.filter((arg) => !arg.startsWith("--"));

const api = anyApi;
const client = new ConvexHttpClient(url);
const ownerKey = randomBytes(24).toString("hex");
const topic = topicArg ?? "vaccines";
const answer =
  answerArg ??
  "A vaccine gives your body a harmless piece of the germ, or the instructions to make one, " +
    "so you don't actually get sick from it. Your immune system notices that piece, treats it " +
    "as an invader, and makes antibodies that fit it. There is also something about memory. " +
    "And honestly I think the vaccine itself kills the virus directly, a bit like an antibiotic does.";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

console.log("services connected:", await client.query(api.health.check, {}));

const sessionId = await client.mutation(api.sessions.create, { exam: topic, ownerKey });
console.log("session:", `/s/${sessionId}`);

if (live) {
  console.log("Open that link now. Speaking starts in 12 seconds.");
  await sleep(12_000);
  const all = answer.split(/\s+/);
  for (let count = 3; count < all.length + 3; count += 3) {
    const text = all.slice(0, count).join(" ");
    await client.mutation(api.live.push, { sessionId, ownerKey, text, speaking: true });
    await sleep(350);
  }
  await client.mutation(api.live.push, { sessionId, ownerKey, text: answer, speaking: false });
  await sleep(2_000);
} else {
  await client.mutation(api.live.push, {
    sessionId,
    ownerKey,
    text: answer.slice(0, 160),
    speaking: true,
  });
}
console.log("live caption:", await client.query(api.live.get, { sessionId }));

await client.mutation(api.sessions.submitAnswer, { sessionId, ownerKey, text: answer, via: "typed" });

let session = await client.query(api.sessions.get, { sessionId });
const started = Date.now();
while (session.status === "judging" && Date.now() - started < 90_000) {
  await sleep(1000);
  session = await client.query(api.sessions.get, { sessionId });
}

console.log(`\nstatus: ${session.status} after ${Math.round((Date.now() - started) / 100) / 10}s`);
if (session.judgeError) console.log("examiner said:", session.judgeError);
if (session.judgedBy) console.log("judged by:", session.judgedBy);
for (const idea of session.concepts) {
  console.log(`  ${idea.status.padEnd(9)} ${idea.label}${idea.quote ? `  <- "${idea.quote}"` : ""}`);
}
for (const flag of session.flags) console.log(`  MISTAKE   ${flag.label}  <- "${flag.quote}"`);
console.log("quotes thrown out:", session.rejectedQuotes);
if (session.status === "answering") console.log("next question:", session.question);
