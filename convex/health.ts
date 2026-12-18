import { env, query } from "./_generated/server";

/**
 * Tells the page which outside services are connected, so it can explain
 * what is missing instead of failing. It answers yes or no and never
 * returns a key.
 */
export const check = query({
  args: {},
  handler: async () => ({
    speech: Boolean(env.ASSEMBLYAI_API_KEY),
    examiner: Boolean(env.GROQ_API_KEY),
  }),
});
