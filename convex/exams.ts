import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, env, internalMutation, query } from "./_generated/server";
import {
  BUILD_SCHEMA,
  BUILD_SYSTEM_PROMPT,
  buildExamRequest,
  finishExam,
  parseExamDraft,
} from "./lib/builder";
import {
  MAX_NOTES_CHARS,
  MAX_ROUNDS,
  MAX_TOPIC_CHARS,
  MIN_NOTES_CHARS,
  MIN_TOPIC_CHARS,
} from "./lib/limits";
import { explainFailure, modelChain, runModel } from "./lib/llm";
import { rubricValidator } from "./lib/rubric";
import { examFor } from "./model";
import { allowance, comeBack } from "./usage";

/**
 * Exams: marking sheets anyone with the link can sit.
 *
 * Three ship with Aloud as samples. The rest are written by the AI examiner
 * from notes a learner pastes, or from a topic name. Making one is an
 * "action" because it calls an outside AI service; the result is saved by a
 * mutation, and the notes themselves are never stored.
 */

/** What anyone may see of an exam before sitting it. The answer key is left out. */
export const get = query({
  args: { key: v.string() },
  handler: async (ctx, args) => {
    const exam = await examFor(ctx, args.key);
    if (!exam) return null;
    const { rubric } = exam;
    return {
      key: exam.key,
      title: rubric.title,
      question: rubric.prompt,
      origin: rubric.origin ?? ("sample" as const),
      sourceUrl: rubric.sourceUrl ?? null,
      ideas: rubric.concepts.map((concept) => ({ id: concept.id, label: concept.label })),
      maxRounds: MAX_ROUNDS,
    };
  },
});

/** Writes an exam from pasted notes, or from a topic name when there are no notes. */
export const build = action({
  args: { notes: v.optional(v.string()), topic: v.optional(v.string()) },
  handler: async (ctx, args): Promise<{ examId: Id<"exams"> }> => {
    const notes = (args.notes ?? "").trim();
    const topic = (args.topic ?? "").replace(/\s+/g, " ").trim();

    if (notes) {
      if (notes.length < MIN_NOTES_CHARS) {
        throw new ConvexError(
          `Those notes are too short to examine. Paste a few paragraphs, at least ${MIN_NOTES_CHARS} characters.`,
        );
      }
      if (notes.length > MAX_NOTES_CHARS) {
        throw new ConvexError(
          `Those notes are too long for one exam. Paste up to ${MAX_NOTES_CHARS.toLocaleString("en")} characters, about three pages.`,
        );
      }
    } else if (topic.length < MIN_TOPIC_CHARS) {
      throw new ConvexError("Paste some notes or name a topic first.");
    } else if (topic.length > MAX_TOPIC_CHARS) {
      throw new ConvexError(`Keep the topic name under ${MAX_TOPIC_CHARS} characters.`);
    }

    const apiKey = env.GROQ_API_KEY;
    if (!apiKey) {
      throw new ConvexError("The AI examiner is not connected yet, so it cannot write an exam.");
    }

    const budget = await allowance.limit(ctx, "build");
    if (!budget.ok) {
      throw new ConvexError(
        `The examiner has written every exam today's free AI allowance covers. Try again ${comeBack(budget.retryAfter)}, or sit a sample exam.`,
      );
    }

    const result = await runModel({
      apiKey,
      models: modelChain(env.JUDGE_MODELS),
      system: BUILD_SYSTEM_PROMPT,
      user: buildExamRequest({ notes, topic }),
      schema: BUILD_SCHEMA,
      schemaName: "marking_sheet",
      parse: parseExamDraft,
    });
    console.log("exam builder attempts", JSON.stringify(result.attempts));
    if (!result.ok) throw new ConvexError(explainFailure(result.attempts));

    const finished = finishExam(result.output, { notes, topic });
    if (!finished.ok) {
      // Only the reason is logged. Nothing taken from the notes goes into the logs.
      console.log("exam builder gave up:", finished.reason);
      if (finished.reason === "not-in-the-notes") {
        throw new ConvexError(
          "The examiner drafted an exam, but too few of its ideas could be found in your notes, so the draft was thrown away. Try again, or paste a longer passage.",
        );
      }
      throw new ConvexError(
        notes
          ? "The examiner could not find three ideas to examine in those notes. Paste a passage that explains how or why something works."
          : "The examiner could not write an exam for that. Name the topic more exactly, for example “how HTTPS keeps a connection private”.",
      );
    }

    const examId: Id<"exams"> = await ctx.runMutation(internal.exams.save, {
      rubric: finished.rubric,
      dropped: finished.dropped,
      builtBy: result.model,
    });
    return { examId };
  },
});

/** Stores a finished marking sheet. Only the action above can call this. */
export const save = internalMutation({
  args: { rubric: rubricValidator, dropped: v.number(), builtBy: v.string() },
  handler: async (ctx, args): Promise<Id<"exams">> => {
    return await ctx.db.insert("exams", args);
  },
});
