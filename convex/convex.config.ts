import { defineApp } from "convex/server";
import { v } from "convex/values";

/**
 * The secrets this backend can use. Their values are set in the Convex
 * dashboard and never appear in this repository.
 *
 * Every key is optional so the app still deploys and runs before a key is
 * added: the feature that needs it explains what is missing instead.
 */
const app = defineApp({
  env: {
    /** Speech to text (AssemblyAI). */
    ASSEMBLYAI_API_KEY: v.optional(v.string()),
    /** The AI examiner (Groq). */
    GROQ_API_KEY: v.optional(v.string()),
    /** Optional: a comma-separated list of Groq model ids to try, in order. */
    JUDGE_MODELS: v.optional(v.string()),
  },
});

export default app;
