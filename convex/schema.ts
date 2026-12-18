import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  conceptStateValidator,
  flagValidator,
  rubricValidator,
  timedWordValidator,
} from "./lib/rubric";

/**
 * The database.
 *
 * exams     marking sheets the AI examiner wrote from a learner's own material
 * sessions  one sitting of an exam: the marking sheet, the ideas, the verdicts
 * answers   what the learner said, one row per answer
 * timings   when each word was spoken, kept apart so normal reads stay small
 * captions  the words being spoken right now, updated a few times a second
 *
 * Captions live in their own table on purpose. They change constantly, and
 * keeping them apart means the concept map is only re-sent to watchers when
 * the map itself changes.
 */
export default defineSchema({
  /**
   * An exam is a marking sheet that anyone with its link can sit. The notes it
   * was made from are not kept: only the sheet, and the short passage each
   * idea was taken from.
   */
  exams: defineTable({
    rubric: rubricValidator,
    /** Ideas the examiner proposed but could not find in the notes. */
    dropped: v.number(),
    /** Which model wrote the sheet. */
    builtBy: v.string(),
  }),

  sessions: defineTable({
    /** A secret held by the learner's browser. Needed to write; never returned. */
    ownerKey: v.string(),
    /** A copy of the marking sheet, so later edits never change an old receipt. */
    rubric: rubricValidator,
    /**
     * Which exam this is a sitting of: a sample's short name, or the id of a
     * row in `exams`. It lets a learner sit the same exam again.
     */
    examKey: v.optional(v.string()),
    status: v.union(
      v.literal("answering"), // waiting for the learner
      v.literal("judging"), // the AI examiner is reading the answer
      v.literal("stalled"), // the examiner could not be reached; can be retried
      v.literal("done"),
    ),
    /** Which answer we are on, starting at 0. */
    round: v.number(),
    /** The examiner's current question. */
    question: v.string(),
    concepts: v.array(conceptStateValidator),
    flags: v.array(flagValidator),
    /** How many verdicts were thrown away because the quote was not real. */
    rejectedQuotes: v.number(),
    /** Counts examiner runs, so a slow old reply can never overwrite a newer one. */
    judgeRun: v.number(),
    /** Which model judged the latest answer. */
    judgedBy: v.optional(v.string()),
    judgeError: v.optional(v.string()),
    endedAt: v.optional(v.number()),
    finishReason: v.optional(
      v.union(v.literal("all-proven"), v.literal("rounds"), v.literal("ended-early")),
    ),
  }),

  answers: defineTable({
    sessionId: v.id("sessions"),
    round: v.number(),
    question: v.string(),
    text: v.string(),
    via: v.union(v.literal("voice"), v.literal("typed")),
    durationMs: v.optional(v.number()),
  }).index("by_session", ["sessionId", "round"]),

  timings: defineTable({
    sessionId: v.id("sessions"),
    round: v.number(),
    words: v.array(timedWordValidator),
  }).index("by_session", ["sessionId", "round"]),

  captions: defineTable({
    sessionId: v.id("sessions"),
    text: v.string(),
    speaking: v.boolean(),
    /** Ideas whose signal words have been heard in the current answer. */
    warm: v.array(v.string()),
  }).index("by_session", ["sessionId"]),
});
