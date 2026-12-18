import { v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalAction } from "./_generated/server";
import { explainFailure, modelChain, runJudge } from "./lib/llm";
import { buildJudgeRequest, JUDGE_SYSTEM_PROMPT } from "./lib/prompt";
import type { JudgeContext } from "./sessions";

/**
 * The examiner run.
 *
 * This is an "action": the kind of Convex function that is allowed to call
 * outside services. It reads the transcript through a query, asks the AI
 * model, and hands the reply to a mutation. The mutation, not this file,
 * decides what counts as proof.
 */
export const evaluate = internalAction({
  args: { sessionId: v.id("sessions"), run: v.number() },
  handler: async (ctx, args): Promise<null> => {
    const fail = async (error: string): Promise<null> => {
      await ctx.runMutation(internal.sessions.judgeFailed, { ...args, error });
      return null;
    };

    try {
      const context: JudgeContext | null = await ctx.runQuery(
        internal.sessions.judgeContext,
        args,
      );
      if (!context) return null;

      const apiKey = env.GROQ_API_KEY;
      if (!apiKey) return await fail("The AI examiner is not connected yet.");

      const result = await runJudge({
        apiKey,
        models: modelChain(env.JUDGE_MODELS),
        system: JUDGE_SYSTEM_PROMPT,
        user: buildJudgeRequest(context.rubric, context.exchanges, context.provenIds),
      });
      console.log("examiner attempts", JSON.stringify(result.attempts));
      if (!result.ok) return await fail(explainFailure(result.attempts));

      await ctx.runMutation(internal.sessions.applyJudgement, {
        ...args,
        model: result.model,
        output: result.output,
      });
      return null;
    } catch (error) {
      console.error("examiner run failed", error);
      return await fail("The AI examiner hit a problem. Try again.");
    }
  },
});
