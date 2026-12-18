/// <reference types="vite/client" />
import rateLimiter from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { DEFAULT_MODELS } from "../convex/lib/llm";
import schema from "../convex/schema";

/**
 * Whole-exam tests. They run the real backend functions against a mock
 * database, with the AI examiner replaced by a scripted reply, so they need
 * no network and no keys.
 */

const modules = import.meta.glob("../convex/**/*.ts");
const OWNER = "test-owner-key-0123456789abcdef";
const STRANGER = "someone-elses-key-0123456789abcdef";

const ANSWER =
  "A vaccine shows your body a harmless piece of the germ so you do not get sick. " +
  "Then the immune system makes antibodies. I also think it kills the virus like an antibiotic.";

type Reply = { status?: number; verdict?: unknown };

/** Builds a stand-in for the examiner that gives one scripted reply per call. */
function examiner(...replies: Reply[]) {
  const calls: { model: string }[] = [];
  const mock = vi.fn(async (_url: unknown, init?: { body?: unknown }) => {
    calls.push(JSON.parse(String(init?.body)) as { model: string });
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)];
    if (reply.status && reply.status !== 200) {
      return new Response(JSON.stringify({ error: { message: "scripted failure" } }), {
        status: reply.status,
      });
    }
    return new Response(
      JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply.verdict) } }] }),
      { status: 200 },
    );
  });
  vi.stubGlobal("fetch", mock);
  return calls;
}

const FIRST_VERDICT = {
  concepts: [
    { id: "preview", verdict: "explained", quote: "a harmless piece of the germ so you do not get sick", why: "Correct." },
    { id: "response", verdict: "explained", quote: "the body trains an army of defender cells", why: "Invented quote." },
    { id: "memory", verdict: "missing", quote: "", why: "" },
    { id: "faster", verdict: "missing", quote: "", why: "" },
    { id: "herd", verdict: "missing", quote: "", why: "" },
  ],
  misconceptions: [{ id: "medicine", quote: "it kills the virus like an antibiotic", why: "A vaccine trains the body." }],
  next_question: "What stays behind once the response is over?",
};

/**
 * A fresh backend for one test. The rate limiter is a separate component with
 * its own tables, so the mock database has to be told about it.
 */
function backend() {
  const t = convexTest(schema, modules);
  rateLimiter.register(t);
  return t;
}

async function start(t: ReturnType<typeof convexTest>, exam = "vaccines") {
  return await t.mutation(api.sessions.create, { exam, ownerKey: OWNER });
}

/** Runs the examiner job that was scheduled for "now", but not the later timeout. */
async function letExaminerRun(t: ReturnType<typeof convexTest>) {
  vi.advanceTimersByTime(1);
  await t.finishInProgressScheduledFunctions();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("GROQ_API_KEY", "test-key");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("starting a session", () => {
  test("shows the ideas but keeps the answer key and the owner's key private", async () => {
    const t = backend();
    const sessionId = await start(t);
    const session = await t.query(api.sessions.get, { sessionId });

    expect(session?.status).toBe("answering");
    expect(session?.concepts.map((idea) => idea.status)).toEqual(["idle", "idle", "idle", "idle", "idle"]);
    expect(session?.concepts.every((idea) => idea.detail === null)).toBe(true);
    const sent = JSON.stringify(session);
    expect(sent).not.toContain(OWNER);
    expect(sent).not.toContain("signals");
  });

  test("a bad link is simply not found", async () => {
    const t = backend();
    expect(await t.query(api.sessions.get, { sessionId: "not-a-real-id" })).toBeNull();
    expect(await t.query(api.live.get, { sessionId: "not-a-real-id" })).toBeNull();
  });

  test("the topic list has no answer keys", async () => {
    const t = backend();
    const topics = await t.query(api.sessions.topics, {});
    expect(topics.length).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(topics)).not.toContain("detail");
  });
});

describe("live captions", () => {
  test("words appear for watchers and matching ideas warm up", async () => {
    const t = backend();
    const sessionId = await start(t);
    await t.mutation(api.live.push, {
      sessionId,
      ownerKey: OWNER,
      text: "it uses a harmless piece of the virus and your immune system makes antibodies",
      speaking: true,
    });
    const live = await t.query(api.live.get, { sessionId });
    expect(live?.speaking).toBe(true);
    expect(live?.warm.sort()).toEqual(["preview", "response"]);
  });

  test("only the owner can speak in a session", async () => {
    const t = backend();
    const sessionId = await start(t);
    await expect(
      t.mutation(api.live.push, { sessionId, ownerKey: STRANGER, text: "hello there", speaking: true }),
    ).rejects.toThrowError("Only the person who started this session");
    await expect(
      t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: STRANGER, text: ANSWER, via: "typed" }),
    ).rejects.toThrowError("Only the person who started this session");
  });
});

describe("judging an answer", () => {
  test("real quotes prove ideas, invented quotes are thrown out", async () => {
    examiner({ verdict: FIRST_VERDICT });
    const t = backend();
    const sessionId = await start(t);
    await t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: OWNER, text: ANSWER, via: "typed" });
    expect((await t.query(api.sessions.get, { sessionId }))?.status).toBe("judging");

    await letExaminerRun(t);
    const session = await t.query(api.sessions.get, { sessionId });

    expect(session?.status).toBe("answering");
    expect(session?.round).toBe(1);
    expect(session?.question).toBe("What stays behind once the response is over?");
    expect(session?.judgedBy).toBe("openai/gpt-oss-120b");

    const ideas = Object.fromEntries(session!.concepts.map((idea) => [idea.id, idea]));
    expect(ideas.preview.status).toBe("proven");
    expect(ideas.preview.quote).toBe("a harmless piece of the germ so you do not get sick");
    expect(ideas.response.status).toBe("mentioned");
    expect(ideas.response.quote).toBeNull();
    expect(session?.rejectedQuotes).toBe(1);
    expect(session?.flags.map((flag) => flag.id)).toEqual(["medicine"]);
    expect(session?.flags[0].quote).toBe("it kills the virus like an antibiotic");

    // The safety timeout fires much later and must not disturb a finished run.
    vi.runAllTimers();
    await t.finishInProgressScheduledFunctions();
    expect((await t.query(api.sessions.get, { sessionId }))?.status).toBe("answering");
  });

  test("an answer that is too short is refused", async () => {
    const t = backend();
    const sessionId = await start(t);
    await expect(
      t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: OWNER, text: "um, vaccines?", via: "typed" }),
    ).rejects.toThrowError("That was very short");
  });

  test("when one model is busy the next one is asked", async () => {
    const calls = examiner({ status: 429 }, { verdict: FIRST_VERDICT });
    const t = backend();
    const sessionId = await start(t);
    await t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: OWNER, text: ANSWER, via: "typed" });
    await letExaminerRun(t);

    const session = await t.query(api.sessions.get, { sessionId });
    expect(calls.map((call) => call.model)).toEqual(["openai/gpt-oss-120b", "qwen/qwen3.8-27b"]);
    expect(session?.judgedBy).toBe("qwen/qwen3.8-27b");
    expect(session?.status).toBe("answering");
  });

  test("if every model fails the learner can retry", async () => {
    const calls = examiner({ status: 429 });
    const t = backend();
    const sessionId = await start(t);
    await t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: OWNER, text: ANSWER, via: "typed" });
    await letExaminerRun(t);

    let session = await t.query(api.sessions.get, { sessionId });
    expect(session?.status).toBe("stalled");
    expect(session?.judgeError).toContain("busy");
    // Every model in the list was asked once before giving up.
    expect(calls).toHaveLength(DEFAULT_MODELS.length);

    examiner({ verdict: FIRST_VERDICT });
    await t.mutation(api.sessions.retryJudge, { sessionId, ownerKey: OWNER });
    await letExaminerRun(t);
    session = await t.query(api.sessions.get, { sessionId });
    expect(session?.status).toBe("answering");
    expect(session?.answers).toHaveLength(1);
  });

  test("without a key the session explains itself instead of hanging", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    const t = backend();
    const sessionId = await start(t);
    await t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: OWNER, text: ANSWER, via: "typed" });
    await letExaminerRun(t);
    const session = await t.query(api.sessions.get, { sessionId });
    expect(session?.status).toBe("stalled");
    expect(session?.judgeError).toContain("not connected");
  });

  test("an unreadable reply does not hang the session", async () => {
    examiner({ verdict: "I would rather chat about something else." });
    const t = backend();
    const sessionId = await start(t);
    await t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: OWNER, text: ANSWER, via: "typed" });
    await letExaminerRun(t);
    expect((await t.query(api.sessions.get, { sessionId }))?.status).toBe("stalled");
  });

  test("a silent examiner times out", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => undefined)));
    const t = backend();
    const sessionId = await start(t);
    await t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: OWNER, text: ANSWER, via: "typed" });
    vi.advanceTimersByTime(1);
    vi.advanceTimersByTime(130_000);
    await t.finishInProgressScheduledFunctions();
    const session = await t.query(api.sessions.get, { sessionId });
    expect(session?.status).toBe("stalled");
  });
});

describe("finishing", () => {
  test("the exam ends after three answers and then reveals the answer key", async () => {
    examiner({ verdict: FIRST_VERDICT });
    const t = backend();
    const sessionId = await start(t);
    for (let round = 0; round < 3; round++) {
      await t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: OWNER, text: ANSWER, via: "voice" });
      await letExaminerRun(t);
    }
    const session = await t.query(api.sessions.get, { sessionId });
    expect(session?.status).toBe("done");
    expect(session?.finishReason).toBe("rounds");
    expect(session?.answers).toHaveLength(3);
    expect(session?.concepts.every((idea) => typeof idea.detail === "string")).toBe(true);
    await expect(
      t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: OWNER, text: ANSWER, via: "typed" }),
    ).rejects.toThrowError("not waiting for an answer");
  });

  test("the exam ends at once when every idea is proven", async () => {
    const said =
      "First it shows a harmless piece of the germ. Second the immune system makes antibodies for it. " +
      "Third some memory cells stay in the body. Fourth the body reacts much faster to the real germ. " +
      "Fifth when enough people are immune the germ cannot spread.";
    examiner({
      verdict: {
        concepts: [
          { id: "preview", verdict: "explained", quote: "it shows a harmless piece of the germ", why: "" },
          { id: "response", verdict: "explained", quote: "the immune system makes antibodies for it", why: "" },
          { id: "memory", verdict: "explained", quote: "some memory cells stay in the body", why: "" },
          { id: "faster", verdict: "explained", quote: "the body reacts much faster to the real germ", why: "" },
          { id: "herd", verdict: "explained", quote: "when enough people are immune the germ cannot spread", why: "" },
        ],
        misconceptions: [],
        next_question: "",
      },
    });
    const t = backend();
    const sessionId = await start(t);
    await t.mutation(api.sessions.submitAnswer, { sessionId, ownerKey: OWNER, text: said, via: "voice" });
    await letExaminerRun(t);
    const session = await t.query(api.sessions.get, { sessionId });
    expect(session?.status).toBe("done");
    expect(session?.finishReason).toBe("all-proven");
    expect(session?.concepts.every((idea) => idea.status === "proven")).toBe(true);
  });

  test("the owner can end early and keep what was proven", async () => {
    const t = backend();
    const sessionId = await start(t);
    await expect(t.mutation(api.sessions.finish, { sessionId, ownerKey: STRANGER })).rejects.toThrowError();
    await t.mutation(api.sessions.finish, { sessionId, ownerKey: OWNER });
    const session = await t.query(api.sessions.get, { sessionId });
    expect(session?.status).toBe("done");
    expect(session?.finishReason).toBe("ended-early");
  });
});
