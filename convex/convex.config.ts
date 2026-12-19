import rateLimiter from "@convex-dev/rate-limiter/convex.config";
import staticHosting from "@convex-dev/static-hosting/convex.config";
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
  // Aloud has no web endpoints of its own. If it gets any, they will live
  // under /api, so that the site itself can sit at the root address.
  httpPrefix: "/api",
  env: {
    /** Speech to text (AssemblyAI). */
    ASSEMBLYAI_API_KEY: v.optional(v.string()),
    /** The AI examiner (Groq). */
    GROQ_API_KEY: v.optional(v.string()),
    /** Optional: a comma-separated list of Groq model ids to try, in order. */
    JUDGE_MODELS: v.optional(v.string()),
    /** Reads a web page as text, for exams made from a link (Firecrawl). */
    FIRECRAWL_API_KEY: v.optional(v.string()),
    /** Where the page sends error reports (Sentry). Public by design, not a secret. */
    SENTRY_DSN: v.optional(v.string()),
  },
});

// A component is a ready-made piece of backend that plugs into the app. This
// one lets Convex serve the built site at https://<deployment>.convex.site,
// so the pages and the backend live in one place. Nothing is served until
// the site is uploaded with `npm run host:dev` or `npm run deploy`.
app.use(staticHosting, { httpPrefix: "/" });

// This one counts how often something has happened in a period of time. Aloud
// uses it to stay inside the free AI allowance (see convex/usage.ts).
app.use(rateLimiter);

export default app;
