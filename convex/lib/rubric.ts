import { v, type Infer } from "convex/values";

/**
 * The shapes the whole app agrees on.
 *
 * A rubric is the marking sheet for one topic: the ideas a good explanation
 * covers, and the mistakes people commonly make. Writing the shapes as Convex
 * validators means the database, the server functions and the browser all get
 * the same TypeScript types from one definition.
 */

export const conceptValidator = v.object({
  id: v.string(),
  /** Two to five words, shown on the concept map. */
  label: v.string(),
  /** What a correct explanation says. Hidden from the learner until the end. */
  detail: v.string(),
  /** Words that suggest the idea has come up, for the live "hearing this" hint. */
  signals: v.array(v.string()),
  /**
   * Only in exams made from pasted notes: the passage of the notes this idea
   * was taken from, cut from the notes themselves. Hidden until the end.
   */
  source: v.optional(v.string()),
});

/**
 * Where a marking sheet came from.
 *
 * sample  written by hand and shipped with Aloud
 * notes   written by the AI examiner from notes a learner pasted
 * topic   written by the AI examiner from a topic name alone
 * link    written by the AI examiner from the text of a web page
 */
export const originValidator = v.union(
  v.literal("sample"),
  v.literal("notes"),
  v.literal("topic"),
  v.literal("link"),
);

export const misconceptionValidator = v.object({
  id: v.string(),
  label: v.string(),
  /** The mistaken belief, described so the examiner can recognise it. */
  detail: v.string(),
});

export const rubricValidator = v.object({
  slug: v.string(),
  title: v.string(),
  /** One line for the topic card. */
  blurb: v.string(),
  /** The examiner's opening question. */
  prompt: v.string(),
  /** On samples, the source the list follows. On "link" exams, the page it was written from. */
  sourceUrl: v.optional(v.string()),
  /** Only on "link" exams: the page's own title, when it had one. */
  sourceTitle: v.optional(v.string()),
  /** Only on "link" exams: true when the page was too long and only its first part was used. */
  sourceCut: v.optional(v.boolean()),
  concepts: v.array(conceptValidator),
  misconceptions: v.array(misconceptionValidator),
  /** Missing on the hand-written samples, which count as "sample". */
  origin: v.optional(originValidator),
});

/**
 * Where one idea stands for one learner.
 *
 * idle      not heard yet
 * mentioned the examiner heard the term but no real explanation
 * proven    explained correctly, with a quote found in the transcript
 * wrong     something incorrect was said, with a quote found in the transcript
 */
export const conceptStatusValidator = v.union(
  v.literal("idle"),
  v.literal("mentioned"),
  v.literal("proven"),
  v.literal("wrong"),
);

export const conceptStateValidator = v.object({
  id: v.string(),
  status: conceptStatusValidator,
  /** The learner's own words. Present only for "proven" and "wrong". */
  quote: v.optional(v.string()),
  /** The examiner's one-line reason. */
  note: v.optional(v.string()),
  /** Which answer the quote came from (0 is the first). */
  round: v.optional(v.number()),
});

/** A common mistake the learner actually stated. */
export const flagValidator = v.object({
  id: v.string(),
  label: v.string(),
  quote: v.string(),
  note: v.string(),
  round: v.number(),
});

/** What the AI examiner may say about one idea. */
export const verdictValidator = v.union(
  v.literal("explained"),
  v.literal("mentioned"),
  v.literal("wrong"),
  v.literal("missing"),
);

/** The examiner's reply, after it has been read and tidied. */
export const judgeOutputValidator = v.object({
  concepts: v.array(
    v.object({ id: v.string(), verdict: verdictValidator, quote: v.string(), why: v.string() }),
  ),
  misconceptions: v.array(v.object({ id: v.string(), quote: v.string(), why: v.string() })),
  nextQuestion: v.string(),
});

/** One spoken word and when it was said, in milliseconds from the start. */
export const timedWordValidator = v.object({
  text: v.string(),
  start: v.number(),
  end: v.number(),
});

export type Concept = Infer<typeof conceptValidator>;
export type Misconception = Infer<typeof misconceptionValidator>;
export type Rubric = Infer<typeof rubricValidator>;
export type Origin = Infer<typeof originValidator>;
export type ConceptStatus = Infer<typeof conceptStatusValidator>;
export type ConceptState = Infer<typeof conceptStateValidator>;
export type Flag = Infer<typeof flagValidator>;
export type Verdict = Infer<typeof verdictValidator>;
export type JudgeOutput = Infer<typeof judgeOutputValidator>;
export type TimedWord = Infer<typeof timedWordValidator>;
