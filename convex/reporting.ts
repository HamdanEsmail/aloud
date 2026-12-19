import { env, query } from "./_generated/server";

/**
 * Tells the page where to send error reports (Sentry's "DSN"), or null when
 * none is set, in which case the page sends nothing. A DSN only lets someone
 * send errors in, never read them, so it is safe to hand to the page.
 */
export const address = query({
  args: {},
  handler: async () => env.SENTRY_DSN || null,
});
