import { parseJudgeOutput, type JudgeOutput } from "./judging";
import { JUDGE_SCHEMA } from "./prompt";

/**
 * Calls the AI examiner.
 *
 * Aloud runs on free AI tiers, which are rate limited and occasionally down.
 * So there is a chain of models: if one is busy or replies with something
 * unreadable, the next one is asked. Each model is first asked for a reply in
 * a strict shape, then in looser forms if it does not support that.
 *
 * The examiner has two jobs, and both go through `runModel`: marking an
 * answer (`runJudge`), and writing a marking sheet from a learner's notes
 * (see builder.ts).
 */

/**
 * Tried in order. Override with the JUDGE_MODELS setting.
 *
 * These are the general-purpose chat models the Groq account offered on
 * 18 December 2026 (`npx convex run probe:models` lists them). On a scripted
 * answer the first two matched the expected verdicts exactly and the third
 * missed one "mentioned", which is why it comes last.
 */
export const DEFAULT_MODELS = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const TIMEOUT_MS = 20_000;

/**
 * What is left of the free allowance, as the service reports it with every
 * reply. It is logged with each examiner run, so a slow or failed run can be
 * traced to an allowance running out.
 */
export type Quota = {
  requestsLimit?: number;
  requestsLeft?: number;
  requestsResetIn?: string;
  tokensLimit?: number;
  tokensLeft?: number;
  tokensResetIn?: string;
  /** Sent with a "too many requests" reply: how long to wait, in seconds. */
  retryAfter?: string;
};

function readQuota(headers: Headers): Quota | undefined {
  const quota: Quota = {};
  const count = (name: string): number | undefined => {
    const raw = headers.get(name);
    const value = raw === null ? NaN : Number(raw);
    return Number.isFinite(value) ? value : undefined;
  };
  const requestsLimit = count("x-ratelimit-limit-requests");
  const requestsLeft = count("x-ratelimit-remaining-requests");
  const requestsResetIn = headers.get("x-ratelimit-reset-requests");
  const tokensLimit = count("x-ratelimit-limit-tokens");
  const tokensLeft = count("x-ratelimit-remaining-tokens");
  const tokensResetIn = headers.get("x-ratelimit-reset-tokens");
  const retryAfter = headers.get("retry-after");
  if (requestsLimit !== undefined) quota.requestsLimit = requestsLimit;
  if (requestsLeft !== undefined) quota.requestsLeft = requestsLeft;
  if (requestsResetIn) quota.requestsResetIn = requestsResetIn;
  if (tokensLimit !== undefined) quota.tokensLimit = tokensLimit;
  if (tokensLeft !== undefined) quota.tokensLeft = tokensLeft;
  if (tokensResetIn) quota.tokensResetIn = tokensResetIn;
  if (retryAfter) quota.retryAfter = retryAfter;
  return Object.keys(quota).length > 0 ? quota : undefined;
}

export type Attempt = {
  model: string;
  result:
    | "ok"
    | "rate-limited"
    | "rejected-key"
    | "unknown-model"
    | "bad-request"
    | "server-error"
    | "timeout"
    | "network"
    | "unreadable";
  status?: number;
  /** The service's own error text, for the logs. Never shown to learners. */
  detail?: string;
  quota?: Quota;
  ms: number;
};

export type ModelResult<T> =
  | { ok: true; output: T; model: string; attempts: Attempt[] }
  | { ok: false; attempts: Attempt[] };

export type JudgeResult = ModelResult<JudgeOutput>;

/** One question for the model, and how to read its reply. */
export type ModelTask<T> = {
  apiKey: string;
  models: string[];
  system: string;
  user: string;
  /** The reply shape, in JSON Schema, and a short name for it. */
  schema: object;
  schemaName: string;
  /** Reads the reply. Null means it is unusable, and the next model is asked. */
  parse: (raw: string) => T | null;
};

export function modelChain(override: string | undefined): string[] {
  const listed = (override ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  return listed.length > 0 ? listed : DEFAULT_MODELS;
}

type Body = Record<string, unknown>;

/** The same question in three forms, from most to least strict. */
function requestBodies(
  model: string,
  task: Pick<ModelTask<unknown>, "system" | "user" | "schema" | "schemaName">,
): Body[] {
  const base: Body = {
    model,
    // Groq's guidance for its reasoning models is to put every instruction in
    // the user message, so the rules and the transcript travel together.
    messages: [{ role: "user", content: `${task.system}\n\n---\n\n${task.user}` }],
    temperature: 0.2,
    max_completion_tokens: 2500,
  };
  const shaped = (strict: boolean): Body => ({
    ...base,
    response_format: {
      type: "json_schema",
      json_schema: { name: task.schemaName, strict, schema: task.schema },
    },
  });
  const plain: Body = { ...base, response_format: { type: "json_object" } };

  if (model.startsWith("openai/gpt-oss")) {
    // These models think before answering; "low" keeps that short and cheap.
    return [{ ...shaped(true), reasoning_effort: "low" }, shaped(false), plain];
  }
  return [shaped(true), shaped(false), plain];
}

async function callOnce(
  apiKey: string,
  body: Body,
): Promise<{ status: number; content: string | null; detail?: string; quota?: Quota }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const quota = readQuota(response.headers);
    const raw = await response.text();
    if (!response.ok) {
      return { status: response.status, content: null, detail: raw.slice(0, 300), quota };
    }
    const data = JSON.parse(raw) as { choices?: { message?: { content?: unknown } }[] };
    const content = data.choices?.[0]?.message?.content;
    return {
      status: response.status,
      content: typeof content === "string" ? content : null,
      quota,
    };
  } finally {
    clearTimeout(timer);
  }
}

function classify(status: number): Attempt["result"] {
  if (status === 401 || status === 403) return "rejected-key";
  if (status === 404) return "unknown-model";
  if (status === 429) return "rate-limited";
  if (status >= 500) return "server-error";
  if (status >= 400) return "bad-request";
  return "unreadable";
}

/** Asks each model in turn until one gives a reply that `parse` accepts. */
export async function runModel<T>(task: ModelTask<T>): Promise<ModelResult<T>> {
  const attempts: Attempt[] = [];

  for (const model of task.models) {
    for (const body of requestBodies(model, task)) {
      const started = Date.now();
      let result: Attempt["result"];
      let status: number | undefined;
      let detail: string | undefined;
      let quota: Quota | undefined;

      try {
        const reply = await callOnce(task.apiKey, body);
        status = reply.status;
        detail = reply.detail;
        quota = reply.quota;
        const output = reply.content === null ? null : task.parse(reply.content);
        if (output !== null) {
          attempts.push({ model, result: "ok", status, quota, ms: Date.now() - started });
          return { ok: true, output, model, attempts };
        }
        result = reply.content === null ? classify(status) : "unreadable";
      } catch (error) {
        result = error instanceof Error && error.name === "AbortError" ? "timeout" : "network";
      }

      attempts.push({ model, result, status, detail, quota, ms: Date.now() - started });
      // A rejected key fails for every model, so stop here.
      if (result === "rejected-key") return { ok: false, attempts };
      // Only a "bad request" is worth repeating in a looser form. Anything
      // else means this model is unavailable right now: move to the next one.
      if (result !== "bad-request") break;
    }
  }
  return { ok: false, attempts };
}

/** Marks an answer: the model must return a verdict for at least one idea. */
export async function runJudge(options: {
  apiKey: string;
  models: string[];
  system: string;
  user: string;
}): Promise<JudgeResult> {
  return await runModel({
    ...options,
    schema: JUDGE_SCHEMA,
    schemaName: "verdicts",
    parse: (raw) => {
      const output = parseJudgeOutput(raw);
      return output && output.concepts.length > 0 ? output : null;
    },
  });
}

/** A sentence a learner can act on. Details stay in the logs. */
export function explainFailure(attempts: Attempt[]): string {
  if (attempts.some((attempt) => attempt.result === "rejected-key")) {
    return "The AI examiner's key was not accepted.";
  }
  if (attempts.length > 0 && attempts.every((attempt) => attempt.result === "rate-limited")) {
    return "The AI examiner is busy right now. Try again in a minute.";
  }
  return "The AI examiner could not be reached. Try again in a moment.";
}
