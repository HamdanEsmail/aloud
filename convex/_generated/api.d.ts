/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accuracy from "../accuracy.js";
import type * as exams from "../exams.js";
import type * as health from "../health.js";
import type * as judge from "../judge.js";
import type * as lib_accuracy from "../lib/accuracy.js";
import type * as lib_accuracySet from "../lib/accuracySet.js";
import type * as lib_builder from "../lib/builder.js";
import type * as lib_exampleNotes from "../lib/exampleNotes.js";
import type * as lib_judging from "../lib/judging.js";
import type * as lib_limits from "../lib/limits.js";
import type * as lib_link from "../lib/link.js";
import type * as lib_llm from "../lib/llm.js";
import type * as lib_prompt from "../lib/prompt.js";
import type * as lib_quotes from "../lib/quotes.js";
import type * as lib_rubric from "../lib/rubric.js";
import type * as lib_samples from "../lib/samples.js";
import type * as lib_signals from "../lib/signals.js";
import type * as lib_text from "../lib/text.js";
import type * as live from "../live.js";
import type * as model from "../model.js";
import type * as probe from "../probe.js";
import type * as reporting from "../reporting.js";
import type * as sessions from "../sessions.js";
import type * as usage from "../usage.js";
import type * as voice from "../voice.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accuracy: typeof accuracy;
  exams: typeof exams;
  health: typeof health;
  judge: typeof judge;
  "lib/accuracy": typeof lib_accuracy;
  "lib/accuracySet": typeof lib_accuracySet;
  "lib/builder": typeof lib_builder;
  "lib/exampleNotes": typeof lib_exampleNotes;
  "lib/judging": typeof lib_judging;
  "lib/limits": typeof lib_limits;
  "lib/link": typeof lib_link;
  "lib/llm": typeof lib_llm;
  "lib/prompt": typeof lib_prompt;
  "lib/quotes": typeof lib_quotes;
  "lib/rubric": typeof lib_rubric;
  "lib/samples": typeof lib_samples;
  "lib/signals": typeof lib_signals;
  "lib/text": typeof lib_text;
  live: typeof live;
  model: typeof model;
  probe: typeof probe;
  reporting: typeof reporting;
  sessions: typeof sessions;
  usage: typeof usage;
  voice: typeof voice;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
