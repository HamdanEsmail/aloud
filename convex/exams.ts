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
import { checkLink, pageProblemMessage, readPageText } from "./lib/link";
import { explainFailure, modelChain, runModel } from "./lib/llm";
import { rubricValidator } from "./lib/rubric";
import { examFor } from "./model";
import { allowance, comeBack } from "./usage";

/**
 * Exams: marking sheets anyone with the link can sit.
 *
 * Three ship with Aloud as samples. The rest are written by the AI examiner
 * from notes a learner pastes, from a web page they link to, or from a topic
 * name. Making one is an "action" because it calls outside services; the
 * result is saved by a mutation, and the notes or page text are never stored.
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
      sourceTitle: rubric.sourceTitle ?? null,
      sourceCut: rubric.sourceCut ?? false,
      ideas: rubric.concepts.map((concept) => ({ id: concept.id, label: concept.label })),
      maxRounds: MAX_ROUNDS,
    };
  },
});

/**
 * Writes an exam from pasted notes, from a web page (`url`), or from a topic
 * name when there is neither. A link takes the place of notes: the page's
 * text is read first, then everything works exactly as it does for notes.
 */
export const build = action({
  args: {
    notes: v.optional(v.string()),
    topic: v.optional(v.string()),
    url: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ examId: Id<"exams"> }> => {
    let notes = (args.notes ?? "").trim();
    const topic = (args.topic ?? "").replace(/\s+/g, " ").trim();
    const link = args.url?.trim() ? checkLink(args.url) : null;

    if (link) {
      if (!link.ok) throw new ConvexError(link.message);
    } else if (notes) {
      if (notes.length < MIN_NOTES_CHARS) {
        throw new ConvexError(
          `Those notes are a bit short to test you on. Paste a few paragraphs, at least ${MIN_NOTES_CHARS} characters.`,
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
      throw new ConvexError("The AI examiner isn't connected yet, so it can't write an exam.");
    }

    const usedUp = (retryAfter: number) =>
      new ConvexError(
        `That's every exam today's free AI allowance covers. Try again ${comeBack(retryAfter)}, or have a go at a sample.`,
      );

    // The page that was read, when the exam comes from a link.
    let page: { url: string; title: string; cut: boolean } | null = null;
    if (link?.ok) {
      const firecrawlKey = env.FIRECRAWL_API_KEY;
      if (!firecrawlKey) {
        console.log("page not read: no-key");
        throw new ConvexError(pageProblemMessage("no-key"));
      }
      // Reading a page uses up one of Firecrawl's free pages, so first make
      // sure the exam itself can still be written today. This only looks.
      const exams = await allowance.check(ctx, "build");
      if (!exams.ok) throw usedUp(exams.retryAfter);
      const pages = await allowance.limit(ctx, "link");
      if (!pages.ok) {
        throw new ConvexError(
          `That's every web page Aloud can read today. Try again ${comeBack(pages.retryAfter)}, or copy the text and paste it here instead.`,
        );
      }

      const read = await readPageText(link.url, firecrawlKey);
      if (!read.ok) {
        // Only the reason, the status codes and the site's name are logged:
        // never the key, the page text, or the full address.
        console.log(
          "page not read:",
          read.problem,
          read.status ?? "-",
          read.pageStatus ?? "-",
          link.host,
        );
        throw new ConvexError(read.message);
      }
      console.log("page read:", link.host, read.text.length, read.cut ? "cut" : "whole");
      notes = read.text;
      page = { url: link.url, title: read.title, cut: read.cut };
    }

    const budget = await allowance.limit(ctx, "build");
    if (!budget.ok) throw usedUp(budget.retryAfter);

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
          page
            ? "The examiner drafted an exam, but too few of its ideas were actually on that page, so the draft was thrown out. Try again, or paste the part of the page you want to be tested on."
            : "The examiner drafted an exam, but too few of its ideas were actually in your notes, so the draft was thrown out. Try again, or paste a longer passage.",
        );
      }
      throw new ConvexError(
        page
          ? "The examiner couldn't find three ideas to test on that page. Try a page that explains how or why something works, or paste the text instead."
          : notes
            ? "The examiner couldn't find three ideas to test in those notes. Paste a passage that explains how or why something works."
            : "The examiner couldn't write an exam for that. Name the topic more exactly, like “how HTTPS keeps a connection private”.",
      );
    }

    // An exam from a link is marked as one, and keeps where it came from.
    // The page text itself is not kept, just like notes.
    const rubric = page
      ? {
          ...finished.rubric,
          origin: "link" as const,
          blurb: "Made from a web page.",
          sourceUrl: page.url,
          ...(page.title ? { sourceTitle: page.title } : {}),
          sourceCut: page.cut,
        }
      : finished.rubric;

    const examId: Id<"exams"> = await ctx.runMutation(internal.exams.save, {
      rubric,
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
