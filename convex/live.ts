import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { MAX_ANSWER_CHARS } from "./lib/limits";
import { warmIds } from "./lib/signals";
import { captionFor, ownedSession, setCaption } from "./model";

/**
 * The fast loop: words on screen while someone is still talking.
 *
 * The speaker's browser sends the text so far a couple of times a second.
 * Everyone watching the session is subscribed to `get`, so they see the words
 * and the "hearing this" hints appear without refreshing.
 */

export const push = mutation({
  args: {
    sessionId: v.id("sessions"),
    ownerKey: v.string(),
    text: v.string(),
    speaking: v.boolean(),
  },
  handler: async (ctx, args): Promise<null> => {
    const session = await ownedSession(ctx, args.sessionId, args.ownerKey);
    // An update can arrive just after the answer was handed in. That is fine.
    if (session.status !== "answering") return null;

    const text = args.text.slice(-MAX_ANSWER_CHARS);
    const unproven = session.rubric.concepts.filter(
      (concept) =>
        session.concepts.find((state) => state.id === concept.id)?.status !== "proven",
    );
    await setCaption(ctx, session._id, {
      text,
      speaking: args.speaking,
      warm: warmIds(unproven, text),
    });
    return null;
  },
});

export const get = query({
  args: { sessionId: v.string() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("sessions", args.sessionId);
    if (!id) return null;
    const caption = await captionFor(ctx, id);
    if (!caption) return null;
    return { text: caption.text, speaking: caption.speaking, warm: caption.warm };
  },
});
