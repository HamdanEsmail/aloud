// The accuracy measurement: how often the examiner's ticks agree with marks
// fixed in advance, next to the same numbers for the plain keyword matcher.
//
//   node scripts/accuracy.mjs                 measure every answer not yet measured
//   node scripts/accuracy.mjs --only=vaccines-01,vaccines-02
//   node scripts/accuracy.mjs --model=<id>    use this examiner model
//   node scripts/accuracy.mjs --fresh         throw away earlier results and start again
//   node scripts/accuracy.mjs --dry           keyword matcher only: uses no AI allowance
//
// The answers and their marks live in convex/lib/accuracySet.ts. Results are
// saved to docs/accuracy/results.json one by one, so a run that stops (the
// free allowance runs out, say) picks up where it left off next time. At the
// end it writes docs/accuracy/summary.md.
//
// Why it goes through the Convex command line: the scoring code is TypeScript
// in convex/lib, and those files import each other in a way Node cannot load
// directly. So the scoring runs on the Convex backend (accuracy:report) and
// this script only moves results around and prints them. There is one copy of
// the scoring, and it is the one the tests check.
//
// Needs `npx convex dev` running, so the backend has the accuracy functions.
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "docs", "accuracy");
const resultsFile = path.join(outDir, "results.json");
const summaryFile = path.join(outDir, "summary.md");

/** One judgement uses about this many tokens of the per-minute allowance. */
const TOKENS_PER_CALL = 1400;
/** How long to wait between calls when the service says nothing about its allowance. */
const DEFAULT_PAUSE_MS = 13_000;
/** Never wait longer than this between two calls. */
const MAX_PAUSE_MS = 70_000;

// --- Options ----------------------------------------------------------------

const argv = process.argv.slice(2);
const option = (name) => {
  const found = argv.find((arg) => arg === `--${name}` || arg.startsWith(`--${name}=`));
  if (!found) return undefined;
  return found.includes("=") ? found.slice(found.indexOf("=") + 1) : true;
};
const dry = option("dry") === true;
const fresh = option("fresh") === true;
const model = typeof option("model") === "string" ? option("model") : undefined;
const only =
  typeof option("only") === "string"
    ? option("only")
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : [];

// --- Talking to Convex ------------------------------------------------------

/**
 * Runs one Convex function through the command line and returns what it gave
 * back. No shell is involved, so the JSON arguments arrive untouched (going
 * through npx on Windows mangles the quotes).
 */
function convexRun(name, args) {
  return new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      ["node_modules/convex/bin/main.js", "run", name, JSON.stringify(args)],
      { cwd: root, maxBuffer: 16 * 1024 * 1024, windowsHide: true },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(`convex run ${name} failed:\n${(stderr || stdout || error.message).trim()}`));
          return;
        }
        // When its output goes to a pipe, the CLI prints the result as JSON.
        const text = stdout.trim();
        const start = text.search(/[[{]/);
        try {
          resolve(JSON.parse(start >= 0 ? text.slice(start) : text));
        } catch {
          reject(new Error(`convex run ${name} printed something that is not JSON:\n${text.slice(0, 500)}`));
        }
      },
    );
  });
}

// --- Small helpers ----------------------------------------------------------

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Reads the service's durations, such as "7.66s", "1m2.5s" or "120ms", as milliseconds. */
function durationMs(text) {
  if (typeof text !== "string") return undefined;
  let total = 0;
  let found = false;
  for (const match of text.matchAll(/(\d+(?:\.\d+)?)(ms|h|m|s)/g)) {
    const value = Number(match[1]);
    const unit = { ms: 1, s: 1000, m: 60_000, h: 3_600_000 }[match[2]];
    total += value * unit;
    found = true;
  }
  if (!found && /^\d+(?:\.\d+)?$/.test(text.trim())) return Number(text) * 1000; // retry-after: plain seconds
  return found ? total : undefined;
}

/**
 * How long to wait before the next call, from what the service said about its
 * per-minute token allowance. If there is room for another judgement, go on
 * almost at once; if not, wait until the allowance has refilled.
 */
function pauseAfter(quota) {
  if (!quota || typeof quota.tokensLeft !== "number") return DEFAULT_PAUSE_MS;
  if (quota.tokensLeft >= TOKENS_PER_CALL * 1.5) return 1000;
  const reset = durationMs(quota.tokensResetIn);
  if (reset === undefined) return DEFAULT_PAUSE_MS;
  return Math.min(reset + 1000, MAX_PAUSE_MS);
}

const percent = (fraction) => (fraction === null ? "n/a" : `${Math.round(fraction * 100)}%`);
const list = (ids) => (ids === null ? "not measured" : ids.length ? ids.join(", ") : "(none)");

function headline(name, tally) {
  return (
    `${name}: ${tally.ticksGiven} ticks given, ${tally.ticksRight} right, ` +
    `${tally.ticksWrong} wrong (credit not earned), ${tally.ticksMissed} missed. ` +
    `Precision ${percent(tally.precision)}, recall ${percent(tally.recall)}.`
  );
}

async function loadResults() {
  try {
    const saved = JSON.parse(await readFile(resultsFile, "utf8"));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

async function saveResults(results) {
  await mkdir(outDir, { recursive: true });
  await writeFile(resultsFile, JSON.stringify(results, null, 2) + "\n");
}

/** Only what the scoring needs, which keeps the command line short. */
const forReport = (result) => ({
  id: result.id,
  states: result.states === null ? null : result.states.map(({ id, status }) => ({ id, status })),
  flags: result.flags,
});

// --- Dry run: the keyword matcher only ---------------------------------------

async function dryRun(all) {
  const ids = only.length ? only : all.map((entry) => entry.id);
  const { score, cases } = await convexRun("accuracy:report", {
    results: ids.map((id) => ({ id, states: null, flags: [] })),
  });
  console.log(`Dry run: the keyword matcher on ${cases.length} answers. The AI examiner was not used.\n`);
  for (const line of cases) {
    console.log(
      `  ${line.keywordMatch ? "match" : "DIFF "}  ${line.id.padEnd(22)} ${line.kind.padEnd(20)}` +
        ` expected: ${list(line.expected)}  |  keyword: ${list(line.keyword)}`,
    );
  }
  console.log(`\n${headline("Keyword matcher", score.keyword)}`);
  console.log(`Answers where the keyword ticks match exactly: ${cases.filter((c) => c.keywordMatch).length} of ${cases.length}.`);
}

// --- The summary --------------------------------------------------------------

async function writeSummary(results) {
  const measured = results.filter((result) => result.ok);
  if (measured.length === 0) return;
  const { score, cases } = await convexRun("accuracy:report", { results: measured.map(forReport) });
  const models = [...new Set(measured.map((result) => result.model))];
  const kinds = new Map(cases.map((line) => [line.id, line.kind]));
  const table = score.examiner.table;
  const statuses = ["proven", "mentioned", "wrong", "idle"];

  const lines = [
    "# Examiner accuracy",
    "",
    `Measured on ${new Date().toISOString().slice(0, 10)} with ${models.join(", ")}. ` +
      `${measured.length} answers, ${score.examiner.measured} ideas.`,
    "",
    "Each answer was written in advance and every idea in it was given a fixed mark",
    "(explained, mentioned, wrong or missing) before anything was measured. The answers",
    "and marks are in `convex/lib/accuracySet.ts`. A tick is credit for an idea: for the",
    "examiner, a final state of proven; for the keyword matcher, the live hint lighting up.",
    "A tick is right when the idea was marked explained.",
    "",
    "## Headline",
    "",
    `- ${headline("Examiner", score.examiner)}`,
    `- ${headline("Keyword matcher", score.keyword)}`,
    "",
    "Precision: of the ticks given, the share that were earned. Recall: of the ideas",
    "really explained, the share that got a tick.",
    "",
    "## Expected mark against the examiner's final state",
    "",
    `| expected | ${statuses.join(" | ")} |`,
    `| --- | ${statuses.map(() => "---:").join(" | ")} |`,
    ...Object.entries(table).map(
      ([expected, row]) => `| ${expected} | ${statuses.map((status) => row[status]).join(" | ")} |`,
    ),
    "",
    "## Common mistakes",
    "",
    `Mistakes the answers really stated: ${score.examiner.flags.caught} caught, ` +
      `${score.examiner.flags.missed} missed. Mistakes raised that were not stated: ` +
      `${score.examiner.flags.unexpected}.`,
    "",
    "## Every answer",
    "",
    "Ticks are listed by idea id. \"yes\" means the ticks match the marks exactly.",
    "",
    "| id | kind | expected ticks | examiner ticks | match | keyword ticks | match |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...cases.map(
      (line) =>
        `| ${line.id} | ${kinds.get(line.id)} | ${list(line.expected)} | ${list(line.examiner)} | ` +
        `${line.examinerMatch ? "yes" : "no"} | ${list(line.keyword)} | ${line.keywordMatch ? "yes" : "no"} |`,
    ),
    "",
    `Quotes the examiner gave that were not in the answer, and so were thrown away: ` +
      `${measured.reduce((sum, result) => sum + (result.rejectedQuotes ?? 0), 0)}.`,
    "",
    "Rerun with `node scripts/accuracy.mjs --fresh`. Raw results: `docs/accuracy/results.json`.",
    "",
  ];
  await mkdir(outDir, { recursive: true });
  await writeFile(summaryFile, lines.join("\n"));

  console.log(`\n${headline("Examiner", score.examiner)}`);
  console.log(headline("Keyword matcher", score.keyword));
  console.log(`Summary written to ${path.relative(root, summaryFile)}`);
}

// --- The measurement ------------------------------------------------------------

async function main() {
  const all = await convexRun("accuracy:cases", {});
  const known = new Set(all.map((entry) => entry.id));
  const unknown = only.filter((id) => !known.has(id));
  if (unknown.length) {
    console.error(`Unknown answer ids: ${unknown.join(", ")}`);
    process.exit(1);
  }

  if (dry) {
    await dryRun(all);
    return;
  }

  let results = fresh ? [] : await loadResults();
  if (fresh) await saveResults(results);
  const done = new Set(results.filter((result) => result.ok).map((result) => result.id));
  const todo = all.map((entry) => entry.id).filter((id) => !done.has(id) && (only.length === 0 || only.includes(id)));

  console.log(`${done.size} answers already measured, ${todo.length} to go.`);
  let stopped = false;
  for (const [index, id] of todo.entries()) {
    const args = model ? { ids: [id], model } : { ids: [id] };
    let reply;
    try {
      reply = await convexRun("accuracy:run", args);
    } catch (error) {
      console.error(`\n${error.message}`);
      stopped = true;
      break;
    }
    if (!reply.connected) {
      console.error("\nThe AI examiner is not connected (GROQ_API_KEY is not set on the backend).");
      stopped = true;
      break;
    }
    const result = reply.cases[0];
    if (!result || !result.ok) {
      console.error(`\n${id}: the examiner did not answer (${result?.result ?? "no reply"}).`);
      const wait = durationMs(result?.quota?.retryAfter);
      if (wait !== undefined) console.error(`The service asked to wait about ${Math.ceil(wait / 1000)} seconds.`);
      stopped = true;
      break;
    }

    results = [...results.filter((saved) => saved.id !== id), { ...result, measuredAt: new Date().toISOString() }];
    await saveResults(results);
    const proven = result.states.filter((state) => state.status === "proven").map((state) => state.id);
    console.log(`  ${id.padEnd(22)} proven: ${list(proven)}  (${result.ms} ms)`);

    if (result.quota && result.quota.requestsLeft === 0) {
      console.error("\nThe daily request allowance is used up.");
      stopped = todo.length > index + 1;
      break;
    }
    if (index < todo.length - 1) await sleep(pauseAfter(result.quota));
  }

  if (stopped) {
    const left = all.filter((entry) => !results.some((result) => result.ok && result.id === entry.id)).length;
    console.error(`Stopped with ${left} answers still to measure. What was measured is saved.`);
    console.error("To carry on later, run the same command again: node scripts/accuracy.mjs");
  }
  await writeSummary(results);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
