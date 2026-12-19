import { DAY, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";
import { BUILDS_PER_DAY, JUDGEMENTS_PER_DAY, LINKS_PER_DAY } from "./lib/limits";

/**
 * The free AI allowance.
 *
 * The examiner runs on a free tier with a daily limit. Aloud has no accounts,
 * so these caps cover everyone together. Each one is a daily budget: when it
 * is spent, the learner is told when to come back instead of an exam hanging
 * on a request that will be refused.
 *
 * The counting is done by Convex's rate limiter component, inside the same
 * transaction as the work it guards. If saving an answer fails for any other
 * reason, the count is rolled back with it.
 */
export const allowance = new RateLimiter(components.rateLimiter, {
  /** One answer marked by the examiner. */
  judgement: { kind: "fixed window", rate: JUDGEMENTS_PER_DAY, period: DAY },
  /** One exam written from notes or a topic name. */
  build: { kind: "fixed window", rate: BUILDS_PER_DAY, period: DAY },
  /** One web page read by Firecrawl, for an exam made from a link. */
  link: { kind: "fixed window", rate: LINKS_PER_DAY, period: DAY },
});

/** "in about 20 minutes", "in about 3 hours": when to try again. */
export function comeBack(retryAfterMs: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / 60_000));
  if (minutes < 90) return `in about ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const hours = Math.ceil(minutes / 60);
  return `in about ${hours} hours`;
}
