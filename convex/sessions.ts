import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { applyVerdict, initialStates } from "./lib/judging";
import {
  JUDGE_PATIENCE_MS,
  MAX_ANSWER_CHARS,
  MAX_HISTORY,
  MAX_ROUNDS,
  MAX_TIMED_WORDS,
  MIN_ANSWER_WORDS,
} from "./lib/limits";
import type { Exchange } from "./lib/prompt";
import { judgeOutputValidator, timedWordValidator, type Rubric } from "./lib/rubric";
import { findSample, SAMPLE_TOPICS } from "./lib/samples";
import { words } from "./lib/text";
import { answersFor, examFor, ownedSession, setCaption } from "./model";
import { allowance, comeBack } from "./usage";

/**
 * One oral exam, from the first question to the receipt.
 *
 * Queries read and stay live: every page showing a session gets the new state
 * the moment it changes. Mutations change data, and each one is all-or-nothing.
 */

const QUIET = { text: "", speaking: false, warm: [] as string[] };
const OWNER_KEY = /^[A-Za-z0-9_-]{20,100}$/;

/**
 * Which exam a session is a sitting of. Sessions from before exams could be
 * made from notes have no key stored, but they were all samples.
 */
function examKeyOf(session: Doc<"sessions">): string | null {
  if (session.examKey) return session.examKey;
  return findSample(session.rubric.slug) ? session.rubric.slug : null;
}

/** What anyone with the link may see. The owner's key is never included. */
function publicView(session: Doc<"sessions">) {
  const done = session.status === "done";
  const byId = new Map(session.rubric.concepts.map((concept) => [concept.id, concept]));
  return {
    id: session._id,
    startedAt: session._creationTime,
    topic: session.rubric.slug,
    examKey: examKeyOf(session),
    origin: session.rubric.origin ?? ("sample" as const),
    title: session.rubric.title,
    sourceUrl: session.rubric.sourceUrl ?? null,
    sourceTitle: session.rubric.sourceTitle ?? null,
    sourceCut: session.rubric.sourceCut ?? false,
    status: session.status,
    round: session.round,
    maxRounds: MAX_ROUNDS,
    question: session.question,
    concepts: session.concepts.map((state) => {
      const concept = byId.get(state.id);
      return {
        id: state.id,
        label: concept?.label ?? state.id,
        status: state.status,
        quote: state.quote ?? null,
        note: state.note ?? null,
        round: state.round ?? null,
        // The answer key stays hidden until the exam is over. So does the
        // passage of the learner's notes that the idea was taken from.
        detail: done ? (concept?.detail ?? null) : null,
        source: done ? (concept?.source ?? null) : null,
      };
    }),
    flags: session.flags,
    rejectedQuotes: session.rejectedQuotes,
    judgedBy: session.judgedBy ?? null,
    judgeError: session.judgeError ?? null,
    finishReason: session.finishReason ?? null,
    endedAt: session.endedAt ?? null,
  };
}

/** The sample topics for the home page, without their answer keys. */
export const topics = query({
  args: {},
  handler: async () =>
    SAMPLE_TOPICS.map((topic) => ({
      slug: topic.slug,
      title: topic.title,
      blurb: topic.blurb,
      ideas: topic.concepts.length,
    })),
});

/** Everything a page needs to show one session. Returns null for a bad link. */
export const get = query({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("sessions", args.sessionId);
    if (!id) return null;
    const session = await ctx.db.get("sessions", id);
    if (!session) return null;
    const answers = await answersFor(ctx, id);
    return {
      ...publicView(session),
      answers: answers.map((answer) => ({
        round: answer.round,
        question: answer.question,
        text: answer.text,
        via: answer.via,
        durationMs: answer.durationMs ?? null,
      })),
    };
  },
});

/**
 * One line per session, for the "your exams" list. Aloud has no accounts, so
 * the browser remembers which sessions it started and asks about those. It
 * returns nothing that the session's own link does not already show.
 */
export const summaries = query({
  args: { ids: v.array(v.string()) },
  handler: async (ctx, args) => {
    const found = await Promise.all(
      args.ids.slice(0, MAX_HISTORY).map(async (raw) => {
        const id = ctx.db.normalizeId("sessions", raw);
        return id ? await ctx.db.get("sessions", id) : null;
      }),
    );
    return found
      .filter((session): session is Doc<"sessions"> => session !== null)
      .map((session) => ({
        id: session._id,
        title: session.rubric.title,
        examKey: examKeyOf(session),
        status: session.status,
        proven: session.concepts.filter((state) => state.status === "proven").length,
        total: session.concepts.length,
        startedAt: session._creationTime,
        endedAt: session.endedAt ?? null,
      }));
  },
});

/**
 * When each word of a finished exam was spoken, so that it can be played back
 * at the pace it was said. Typed answers have no timings. Only the receipt of
 * an exam with a spoken answer asks for this.
 */
export const timings = query({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("sessions", args.sessionId);
    if (!id) return [];
    const session = await ctx.db.get("sessions", id);
    if (!session || session.status !== "done") return [];
    const rows = await ctx.db
      .query("timings")
      .withIndex("by_session", (q) => q.eq("sessionId", id))
      .take(MAX_ROUNDS);
    return rows.map((row) => ({ round: row.round, words: row.words }));
  },
});

/** Starts a sitting of an exam: a sample, or one made from someone's notes. */
export const create = mutation({
  args: { exam: v.string(), ownerKey: v.string() },
  handler: async (ctx, args): Promise<Id<"sessions">> => {
    const exam = await examFor(ctx, args.exam);
    if (!exam) throw new ConvexError("Can't find that exam. Check the link?");
    if (!OWNER_KEY.test(args.ownerKey)) throw new ConvexError("This browser sent a bad key.");
    const { rubric } = exam;

    const sessionId = await ctx.db.insert("sessions", {
      ownerKey: args.ownerKey,
      rubric,
      examKey: exam.key,
      status: "answering",
      round: 0,
      question: rubric.prompt,
      concepts: initialStates(rubric),
      flags: [],
      rejectedQuotes: 0,
      judgeRun: 0,
    });
    await ctx.db.insert("captions", { sessionId, ...QUIET });
    return sessionId;
  },
});

/** Hands the examiner an answer and asks for it to be checked. */
async function startJudging(ctx: MutationCtx, session: Doc<"sessions">): Promise<void> {
  // Each answer the examiner marks comes out of the day's free allowance.
  // Throwing here undoes the whole mutation, so nothing is left half-saved.
  const budget = await allowance.limit(ctx, "judgement");
  if (!budget.ok) {
    throw new ConvexError(
      `That's every answer today's free AI allowance covers. Try again ${comeBack(budget.retryAfter)}.`,
    );
  }

  const run = session.judgeRun + 1;
  await ctx.db.patch("sessions", session._id, {
    status: "judging",
    judgeRun: run,
    judgeError: undefined,
  });
  // The examiner is an outside AI service, so it runs in the background. These
  // two jobs are only scheduled if this mutation succeeds as a whole.
  await ctx.scheduler.runAfter(0, internal.judge.evaluate, { sessionId: session._id, run });
  await ctx.scheduler.runAfter(JUDGE_PATIENCE_MS, internal.sessions.judgeFailed, {
    sessionId: session._id,
    run,
    error: "The examiner took too long to reply.",
  });
}

/** Saves one answer, spoken or typed, and sends it to the examiner. */
export const submitAnswer = mutation({
  args: {
    sessionId: v.id("sessions"),
    ownerKey: v.string(),
    text: v.string(),
    via: v.union(v.literal("voice"), v.literal("typed")),
    words: v.optional(v.array(timedWordValidator)),
    durationMs: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<null> => {
    const session = await ownedSession(ctx, args.sessionId, args.ownerKey);
    if (session.status !== "answering") {
      throw new ConvexError("The examiner isn't waiting for an answer right now.");
    }
    const text = args.text.trim();
    if (words(text).length < MIN_ANSWER_WORDS) {
      throw new ConvexError("That was a bit short. Give it a sentence or two.");
    }
    if (text.length > MAX_ANSWER_CHARS) {
      throw new ConvexError("That answer is too long. Keep it under about three minutes.");
    }

    await ctx.db.insert("answers", {
      sessionId: session._id,
      round: session.round,
      question: session.question,
      text,
      via: args.via,
      durationMs: args.durationMs,
    });
    if (args.words && args.words.length > 0) {
      await ctx.db.insert("timings", {
        sessionId: session._id,
        round: session.round,
        words: args.words.slice(0, MAX_TIMED_WORDS),
      });
    }
    await setCaption(ctx, session._id, QUIET);
    await startJudging(ctx, session);
    return null;
  },
});

/** Asks the examiner again after it could not be reached. */
export const retryJudge = mutation({
  args: { sessionId: v.id("sessions"), ownerKey: v.string() },
  handler: async (ctx, args): Promise<null> => {
    const session = await ownedSession(ctx, args.sessionId, args.ownerKey);
    if (session.status !== "stalled") return null;
    await startJudging(ctx, session);
    return null;
  },
});

/** Ends the exam early and produces the receipt from what has been proven. */
export const finish = mutation({
  args: { sessionId: v.id("sessions"), ownerKey: v.string() },
  handler: async (ctx, args): Promise<null> => {
    const session = await ownedSession(ctx, args.sessionId, args.ownerKey);
    if (session.status === "done") return null;
    if (session.status === "judging") {
      throw new ConvexError("The examiner is still checking your last answer.");
    }
    await ctx.db.patch("sessions", session._id, {
      status: "done",
      endedAt: Date.now(),
      finishReason: "ended-early",
      judgeError: undefined,
    });
    await setCaption(ctx, session._id, QUIET);
    return null;
  },
});

// ---------------------------------------------------------------------------
// Internal functions. Only other backend code can call these, never a browser.
// ---------------------------------------------------------------------------

export type JudgeContext = {
  rubric: Rubric;
  /** Ideas already proven, which the examiner can skip. */
  provenIds: string[];
  exchanges: Exchange[];
};

/** What the examiner needs to read. Null if this run is no longer wanted. */
export const judgeContext = internalQuery({
  args: { sessionId: v.id("sessions"), run: v.number() },
  handler: async (ctx, args): Promise<JudgeContext | null> => {
    const session = await ctx.db.get("sessions", args.sessionId);
    if (!session || session.status !== "judging" || session.judgeRun !== args.run) return null;
    const answers = await answersFor(ctx, session._id);
    return {
      rubric: session.rubric,
      provenIds: session.concepts
        .filter((state) => state.status === "proven")
        .map((state) => state.id),
      exchanges: answers.map((answer) => ({ question: answer.question, answer: answer.text })),
    };
  },
});

/** Records the examiner's verdicts, after checking every quote against the transcript. */
export const applyJudgement = internalMutation({
  args: {
    sessionId: v.id("sessions"),
    run: v.number(),
    model: v.string(),
    output: judgeOutputValidator,
  },
  handler: async (ctx, args): Promise<null> => {
    const session = await ctx.db.get("sessions", args.sessionId);
    if (!session || session.status !== "judging" || session.judgeRun !== args.run) return null;

    const answers = await answersFor(ctx, session._id);
    const outcome = applyVerdict({
      rubric: session.rubric,
      answers: answers.map((answer) => answer.text),
      previous: session.concepts,
      flagsSoFar: session.flags,
      output: args.output,
    });

    const checked = {
      concepts: outcome.states,
      flags: outcome.flags,
      rejectedQuotes: session.rejectedQuotes + outcome.rejected,
      judgedBy: args.model,
      judgeError: undefined,
    };
    const outOfRounds = session.round + 1 >= MAX_ROUNDS;
    if (outcome.allProven || outOfRounds) {
      await ctx.db.patch("sessions", session._id, {
        ...checked,
        status: "done",
        endedAt: Date.now(),
        finishReason: outcome.allProven ? "all-proven" : "rounds",
      });
    } else {
      await ctx.db.patch("sessions", session._id, {
        ...checked,
        status: "answering",
        round: session.round + 1,
        question: outcome.nextQuestion ?? session.question,
      });
    }
    return null;
  },
});

/** Marks the examiner as unreachable so the learner can retry. */
export const judgeFailed = internalMutation({
  args: { sessionId: v.id("sessions"), run: v.number(), error: v.string() },
  handler: async (ctx, args): Promise<null> => {
    const session = await ctx.db.get("sessions", args.sessionId);
    if (!session || session.status !== "judging" || session.judgeRun !== args.run) return null;
    await ctx.db.patch("sessions", session._id, { status: "stalled", judgeError: args.error });
    return null;
  },
});

/** True when this caller owns the session and it is waiting for an answer. */
export const canSpeak = internalQuery({
  args: { sessionId: v.id("sessions"), ownerKey: v.string() },
  handler: async (ctx, args): Promise<boolean> => {
    const session = await ctx.db.get("sessions", args.sessionId);
    return !!session && session.ownerKey === args.ownerKey && session.status === "answering";
  },
});
