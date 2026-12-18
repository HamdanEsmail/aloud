import { v } from "convex/values";
import { env, internalAction } from "./_generated/server";
import { applyVerdict, initialStates } from "./lib/judging";
import { modelChain, runJudge, type Attempt } from "./lib/llm";
import { buildJudgeRequest, JUDGE_SYSTEM_PROMPT } from "./lib/prompt";
import { findSample } from "./lib/samples";

/**
 * Developer checks, run from the command line:
 *
 *   npx convex run probe:examiner
 *
 * They are internal, so no browser can call them.
 */

/**
 * A scripted answer about vaccines with known contents: two ideas explained,
 * one only named, two missing, and one planted mistake.
 */
const SCRIPTED_ANSWER =
  "A vaccine gives your body a harmless piece of the germ, or the instructions to make one, " +
  "so you don't actually get sick from it. Your immune system notices that piece, treats it " +
  "as an invader, and makes antibodies that fit it. There is also something about memory. " +
  "And honestly I think the vaccine itself kills the virus directly, a bit like an antibiotic does.";

type ModelReport = {
  model: string;
  attempts: Attempt[];
  verdicts?: string[];
  flags?: string[];
  rejectedQuotes?: number;
  nextQuestion?: string | null;
};

/** Lists the models this Groq key can use, so the fallback list stays real. */
export const models = internalAction({
  args: {},
  handler: async (): Promise<{ connected: boolean; status?: number; models: string[] }> => {
    const apiKey = env.GROQ_API_KEY;
    if (!apiKey) return { connected: false, models: [] };

    const response = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!response.ok) return { connected: true, status: response.status, models: [] };

    const body = (await response.json()) as { data?: { id?: unknown; active?: unknown }[] };
    const ids = (body.data ?? [])
      .filter((model) => model.active !== false)
      .map((model) => model.id)
      .filter((id): id is string => typeof id === "string")
      .sort();
    return { connected: true, status: response.status, models: ids };
  },
});

/** Asks every model in the chain the same question and shows how each one did. */
export const examiner = internalAction({
  args: { topic: v.optional(v.string()), answer: v.optional(v.string()) },
  handler: async (_ctx, args): Promise<{ connected: boolean; models: ModelReport[] }> => {
    const apiKey = env.GROQ_API_KEY;
    if (!apiKey) return { connected: false, models: [] };

    const rubric = findSample(args.topic ?? "vaccines");
    if (!rubric) throw new Error("Unknown topic");
    const answer = args.answer ?? SCRIPTED_ANSWER;
    const user = buildJudgeRequest(rubric, [{ question: rubric.prompt, answer }]);

    const models: ModelReport[] = [];
    for (const model of modelChain(env.JUDGE_MODELS)) {
      const result = await runJudge({ apiKey, models: [model], system: JUDGE_SYSTEM_PROMPT, user });
      if (!result.ok) {
        models.push({ model, attempts: result.attempts });
        continue;
      }
      const outcome = applyVerdict({
        rubric,
        answers: [answer],
        previous: initialStates(rubric),
        flagsSoFar: [],
        output: result.output,
      });
      models.push({
        model,
        attempts: result.attempts,
        verdicts: outcome.states.map(
          (state) => `${state.id}: ${state.status}${state.quote ? ` "${state.quote}"` : ""}`,
        ),
        flags: outcome.flags.map((flag) => `${flag.id} "${flag.quote}"`),
        rejectedQuotes: outcome.rejected,
        nextQuestion: outcome.nextQuestion,
      });
    }
    return { connected: true, models };
  },
});
