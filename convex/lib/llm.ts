import { parseJudgeOutput, type JudgeOutput } from "./judging";
import { JUDGE_SCHEMA } from "./prompt";

/**
 * Calls the AI examiner.
 *
 * Aloud runs on free AI tiers, which are rate limited and occasionally down.
 * So there is a chain of models: if one is busy or replies with something
 * unreadable, the next one is asked. Each model is first asked for a reply in
 * a strict shape, then in looser forms if it does not support that.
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
  ms: number;
};

export type JudgeResult =
  | { ok: true; output: JudgeOutput; model: string; attempts: Attempt[] }
  | { ok: false; attempts: Attempt[] };

export function modelChain(override: string | undefined): string[] {
  const listed = (override ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  return listed.length > 0 ? listed : DEFAULT_MODELS;
}

type Body = Record<string, unknown>;

/** The same question in three forms, from most to least strict. */
function requestBodies(model: string, system: string, user: string): Body[] {
  const base: Body = {
    model,
    // Groq's guidance for its reasoning models is to put every instruction in
    // the user message, so the rules and the transcript travel together.
    messages: [{ role: "user", content: `${system}\n\n---\n\n${user}` }],
    temperature: 0.2,
    max_completion_tokens: 2500,
  };
  const shaped = (strict: boolean): Body => ({
    ...base,
    response_format: {
      type: "json_schema",
      json_schema: { name: "verdicts", strict, schema: JUDGE_SCHEMA },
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
): Promise<{ status: number; content: string | null; detail?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const raw = await response.text();
    if (!response.ok) {
      return { status: response.status, content: null, detail: raw.slice(0, 300) };
    }
    const data = JSON.parse(raw) as { choices?: { message?: { content?: unknown } }[] };
    const content = data.choices?.[0]?.message?.content;
    return { status: response.status, content: typeof content === "string" ? content : null };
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

export async function runJudge(options: {
  apiKey: string;
  models: string[];
  system: string;
  user: string;
}): Promise<JudgeResult> {
  const attempts: Attempt[] = [];

  for (const model of options.models) {
    for (const body of requestBodies(model, options.system, options.user)) {
      const started = Date.now();
      let result: Attempt["result"];
      let status: number | undefined;
      let detail: string | undefined;

      try {
        const reply = await callOnce(options.apiKey, body);
        status = reply.status;
        detail = reply.detail;
        const output = reply.content === null ? null : parseJudgeOutput(reply.content);
        if (output && output.concepts.length > 0) {
          attempts.push({ model, result: "ok", status, ms: Date.now() - started });
          return { ok: true, output, model, attempts };
        }
        result = reply.content === null ? classify(status) : "unreadable";
      } catch (error) {
        result = error instanceof Error && error.name === "AbortError" ? "timeout" : "network";
      }

      attempts.push({ model, result, status, detail, ms: Date.now() - started });
      // A rejected key fails for every model, so stop here.
      if (result === "rejected-key") return { ok: false, attempts };
      // Only a "bad request" is worth repeating in a looser form. Anything
      // else means this model is unavailable right now: move to the next one.
      if (result !== "bad-request") break;
    }
  }
  return { ok: false, attempts };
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
