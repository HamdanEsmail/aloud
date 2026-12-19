import { v } from "convex/values";
import { env, internalAction, internalQuery } from "./_generated/server";
import { baselineTicks, caseRubric, findCase, report as buildReport } from "./lib/accuracy";
import { ACCURACY_SET } from "./lib/accuracySet";
import { applyVerdict, initialStates } from "./lib/judging";
import { modelChain, runJudge, type Quota } from "./lib/llm";
import { buildJudgeRequest, JUDGE_SYSTEM_PROMPT } from "./lib/prompt";
import { conceptStatusValidator, type ConceptStatus } from "./lib/rubric";

/**
 * The accuracy measurement: how often the examiner's ticks agree with marks
 * fixed in advance (convex/lib/accuracySet.ts). Driven from the command line:
 *
 *   node scripts/accuracy.mjs
 *
 * The script calls these one at a time. They are internal, so no browser can
 * call them.
 */

/** Every answer in the set, without the marks, so the script knows what to run. */
export const cases = internalQuery({
  args: {},
  handler: async () => ACCURACY_SET.map((entry) => ({ id: entry.id, topic: entry.topic, kind: entry.kind })),
});

/**
 * Scores whatever has been measured so far. A result with `states: null` was
 * not run past the examiner, so only the keyword matcher is scored on it:
 * that is how `--dry` works without using any of the AI allowance.
 */
export const report = internalQuery({
  args: {
    results: v.array(
      v.object({
        id: v.string(),
        states: v.union(v.null(), v.array(v.object({ id: v.string(), status: conceptStatusValidator }))),
        flags: v.array(v.string()),
      }),
    ),
  },
  handler: async (_ctx, args) => buildReport(args.results),
});

type CaseRun = {
  id: string;
  ok: boolean;
  /** "ok", or why the examiner did not answer (such as "rate-limited"). */
  result: string;
  states: { id: string; status: ConceptStatus; quote: string | null }[];
  flags: string[];
  rejectedQuotes: number;
  keyword: string[];
  quota: Quota | null;
  ms: number;
  model: string;
};

/** The most answers one call may run, so a single call stays well inside the time limit. */
const MAX_IDS = 3;

/**
 * Runs up to three answers past one examiner model, exactly as probe:tricks
 * does, and reports what the examiner left for each idea.
 *
 *   npx convex run accuracy:run '{"ids":["vaccines-01"]}'
 */
export const run = internalAction({
  args: { ids: v.array(v.string()), model: v.optional(v.string()) },
  handler: async (_ctx, args): Promise<{ connected: boolean; model: string; cases: CaseRun[] }> => {
    const model = args.model ?? modelChain(env.JUDGE_MODELS)[0];
    if (args.ids.length > MAX_IDS) throw new Error(`At most ${MAX_IDS} answers per call`);
    // Check every id before using any of the allowance.
    const chosen = args.ids.map(findCase);

    const apiKey = env.GROQ_API_KEY;
    if (!apiKey) return { connected: false, model, cases: [] };

    const runs: CaseRun[] = [];
    for (const entry of chosen) {
      const rubric = caseRubric(entry);
      const keyword = baselineTicks(rubric, entry.answer);
      const user = buildJudgeRequest(rubric, [{ question: rubric.prompt, answer: entry.answer }]);
      const result = await runJudge({ apiKey, models: [model], system: JUDGE_SYSTEM_PROMPT, user });
      const last = result.attempts[result.attempts.length - 1];
      const ms = result.attempts.reduce((sum, attempt) => sum + attempt.ms, 0);
      const quota = last?.quota ?? null;

      if (!result.ok) {
        runs.push({
          id: entry.id,
          ok: false,
          result: last?.result ?? "no attempt",
          states: [],
          flags: [],
          rejectedQuotes: 0,
          keyword,
          quota,
          ms,
          model,
        });
        continue;
      }

      const outcome = applyVerdict({
        rubric,
        answers: [entry.answer],
        previous: initialStates(rubric),
        flagsSoFar: [],
        output: result.output,
      });
      runs.push({
        id: entry.id,
        ok: true,
        result: "ok",
        states: outcome.states.map((state) => ({
          id: state.id,
          status: state.status,
          quote: state.quote ?? null,
        })),
        flags: outcome.flags.map((flag) => flag.id),
        rejectedQuotes: outcome.rejected,
        keyword,
        quota,
        ms,
        model: result.model,
      });
    }
    return { connected: true, model, cases: runs };
  },
});
