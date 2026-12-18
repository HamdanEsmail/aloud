import { ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { MAX_ROUNDS } from "./lib/limits";
import type { Rubric } from "./lib/rubric";
import { findSample } from "./lib/samples";

/**
 * Small database helpers shared by the function files.
 *
 * Aloud has no accounts. Whoever starts a session gets a random secret key,
 * kept in their browser. Anyone with the link can watch; only the key holder
 * can answer.
 */

/** Loads a session and checks that the caller holds its secret key. */
export async function ownedSession(
  ctx: QueryCtx,
  sessionId: Id<"sessions">,
  ownerKey: string,
): Promise<Doc<"sessions">> {
  const session = await ctx.db.get("sessions", sessionId);
  if (!session || session.ownerKey !== ownerKey) {
    throw new ConvexError("Only the person who started this session can do that.");
  }
  return session;
}

/**
 * Finds an exam by its key: the short name of a sample, or the id of an exam
 * the examiner wrote from someone's notes. Null when the key matches neither.
 */
export async function examFor(
  ctx: QueryCtx,
  key: string,
): Promise<{ key: string; rubric: Rubric } | null> {
  const sample = findSample(key);
  if (sample) return { key: sample.slug, rubric: sample };

  const id = ctx.db.normalizeId("exams", key);
  if (!id) return null;
  const exam = await ctx.db.get("exams", id);
  return exam ? { key: id, rubric: exam.rubric } : null;
}

/** The learner's answers so far, oldest first. */
export async function answersFor(
  ctx: QueryCtx,
  sessionId: Id<"sessions">,
): Promise<Doc<"answers">[]> {
  return await ctx.db
    .query("answers")
    .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
    .take(MAX_ROUNDS);
}

export async function captionFor(
  ctx: QueryCtx,
  sessionId: Id<"sessions">,
): Promise<Doc<"captions"> | null> {
  return await ctx.db
    .query("captions")
    .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
    .unique();
}

export async function setCaption(
  ctx: MutationCtx,
  sessionId: Id<"sessions">,
  value: { text: string; speaking: boolean; warm: string[] },
): Promise<void> {
  const caption = await captionFor(ctx, sessionId);
  if (caption) await ctx.db.patch("captions", caption._id, value);
  else await ctx.db.insert("captions", { sessionId, ...value });
}
