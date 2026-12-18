/// <reference types="vite/client" />
import rateLimiter from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { BUILDS_PER_DAY, JUDGEMENTS_PER_DAY } from "../convex/lib/limits";
import schema from "../convex/schema";
import { allowance } from "../convex/usage";

/**
 * Exams made from a learner's own material, sitting the same exam again, and
 * the daily AI allowance. The AI examiner is replaced by scripted replies.
 */

const modules = import.meta.glob("../convex/**/*.ts");
const OWNER = "test-owner-key-0123456789abcdef";

const NOTES = `Plants make their own food. In photosynthesis a leaf uses the energy of sunlight to turn
carbon dioxide and water into sugar. The green pigment chlorophyll is what absorbs the light.
Oxygen is released as a by-product, which is where the oxygen we breathe comes from.
The sugar is the plant's food: it is burned for energy or stored as starch.`;

const SHEET = {
  title: "How plants make food",
  question: "Explain how a plant makes its own food.",
  ideas: [
    {
      label: "Light supplies the energy",
      detail: "The leaf uses the energy of sunlight to drive the reaction.",
      signals: ["sunlight", "energy"],
      source: "a leaf uses the energy of sunlight to turn",
    },
    {
      label: "Carbon dioxide and water go in",
      detail: "Carbon dioxide and water are the raw materials that are turned into sugar.",
      signals: ["carbon dioxide", "water"],
      source: "carbon dioxide and water into sugar",
    },
    {
      label: "Chlorophyll absorbs the light",
      detail: "The green pigment chlorophyll is what captures the light.",
      signals: ["chlorophyll", "pigment"],
      source: "The green pigment chlorophyll is what absorbs the light",
    },
  ],
  mistakes: [],
  problem: "",
};

/** Stands in for the AI service: one scripted reply per call, the last one repeating. */
function examiner(...replies: unknown[]) {
  const mock = vi.fn(async () => {
    const reply = replies[Math.min(mock.mock.calls.length - 1, replies.length - 1)];
    return new Response(
      JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] }),
      { status: 200 },
    );
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

function backend() {
  const t = convexTest(schema, modules);
  rateLimiter.register(t);
  return t;
}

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

describe("making an exam from notes", () => {
  test("the exam can be opened by its link without showing the answer key", async () => {
    examiner(SHEET);
    const t = backend();
    const { examId } = await t.action(api.exams.build, { notes: NOTES });
    const exam = await t.query(api.exams.get, { key: examId });

    expect(exam?.title).toBe("How plants make food");
    expect(exam?.origin).toBe("notes");
    expect(exam?.ideas.map((idea) => idea.label)).toEqual([
      "Light supplies the energy",
      "Carbon dioxide and water go in",
      "Chlorophyll absorbs the light",
    ]);
    const sent = JSON.stringify(exam);
    expect(sent).not.toContain("detail");
    expect(sent).not.toContain("signals");
    expect(sent).not.toContain("raw materials");
  });

  test("sitting it works like a sample, and the receipt shows where each idea came from", async () => {
    examiner(SHEET);
    const t = backend();
    const { examId } = await t.action(api.exams.build, { notes: NOTES });
    const sessionId = await t.mutation(api.sessions.create, { exam: examId, ownerKey: OWNER });

    let session = await t.query(api.sessions.get, { sessionId });
    expect(session?.examKey).toBe(examId);
    expect(session?.origin).toBe("notes");
    expect(session?.question).toBe("Explain how a plant makes its own food.");
    expect(session?.concepts.every((idea) => idea.source === null && idea.detail === null)).toBe(true);

    await t.mutation(api.sessions.finish, { sessionId, ownerKey: OWNER });
    session = await t.query(api.sessions.get, { sessionId });
    expect(session?.concepts[2].source).toBe("The green pigment chlorophyll is what absorbs the light");
  });

  test("a draft that is not grounded in the notes is thrown away", async () => {
    const invented = {
      ...SHEET,
      ideas: SHEET.ideas.map((idea) => ({ ...idea, source: "words that are nowhere in the notes at all" })),
    };
    examiner(invented);
    const t = backend();
    await expect(t.action(api.exams.build, { notes: NOTES })).rejects.toThrowError(
      "were actually in your notes",
    );
  });

  test("notes that are too short or too long are refused before any AI is asked", async () => {
    const asked = examiner(SHEET);
    const t = backend();
    await expect(t.action(api.exams.build, { notes: "Plants make food." })).rejects.toThrowError("a bit short");
    await expect(t.action(api.exams.build, { notes: "word ".repeat(2000) })).rejects.toThrowError("too long");
    await expect(t.action(api.exams.build, {})).rejects.toThrowError("Paste some notes or name a topic");
    expect(asked).not.toHaveBeenCalled();
  });

  test("without a key it explains itself", async () => {
    vi.stubEnv("GROQ_API_KEY", "");
    const t = backend();
    await expect(t.action(api.exams.build, { notes: NOTES })).rejects.toThrowError("isn't connected");
  });
});

describe("making an exam from a topic name", () => {
  test("needs no notes and is marked as the examiner's own draft", async () => {
    examiner({ ...SHEET, ideas: SHEET.ideas.map((idea) => ({ ...idea, source: "" })) });
    const t = backend();
    const { examId } = await t.action(api.exams.build, { topic: "  photosynthesis  " });
    expect((await t.query(api.exams.get, { key: examId }))?.origin).toBe("topic");
  });
});

describe("finding exams", () => {
  test("a sample opens by its short name and a bad link opens nothing", async () => {
    const t = backend();
    expect((await t.query(api.exams.get, { key: "vaccines" }))?.origin).toBe("sample");
    expect(await t.query(api.exams.get, { key: "no-such-exam" })).toBeNull();
    await expect(
      t.mutation(api.sessions.create, { exam: "no-such-exam", ownerKey: OWNER }),
    ).rejects.toThrowError("Can't find that exam");
  });
});

describe("a browser's own exams", () => {
  test("lists a line per session it started, and nothing secret", async () => {
    const t = backend();
    const first = await t.mutation(api.sessions.create, { exam: "vaccines", ownerKey: OWNER });
    const second = await t.mutation(api.sessions.create, { exam: "vaccines", ownerKey: OWNER });
    await t.mutation(api.sessions.finish, { sessionId: second, ownerKey: OWNER });

    const lines = await t.query(api.sessions.summaries, { ids: [first, "not-an-id", second] });
    expect(lines.map((line) => line.status)).toEqual(["answering", "done"]);
    expect(lines.every((line) => line.examKey === "vaccines" && line.total === 5)).toBe(true);
    expect(JSON.stringify(lines)).not.toContain(OWNER);
  });

  test("word timings are kept for playback and only shown once the exam is over", async () => {
    examiner({ concepts: [], misconceptions: [], next_question: "" });
    const t = backend();
    const sessionId = await t.mutation(api.sessions.create, { exam: "vaccines", ownerKey: OWNER });
    await t.mutation(api.sessions.submitAnswer, {
      sessionId,
      ownerKey: OWNER,
      text: "A vaccine shows your body a harmless piece of the germ.",
      via: "voice",
      words: [
        { text: "A", start: 0, end: 120 },
        { text: "vaccine", start: 130, end: 600 },
      ],
      durationMs: 4200,
    });
    expect(await t.query(api.sessions.timings, { sessionId })).toEqual([]);

    await letExaminerRun(t);
    await t.mutation(api.sessions.finish, { sessionId, ownerKey: OWNER });
    const timings = await t.query(api.sessions.timings, { sessionId });
    expect(timings).toHaveLength(1);
    expect(timings[0].words[1]).toEqual({ text: "vaccine", start: 130, end: 600 });
    expect((await t.query(api.sessions.get, { sessionId }))?.answers[0].durationMs).toBe(4200);
  });
});

describe("the daily AI allowance", () => {
  test("when the day's exams are used up, the next one is refused with a time to come back", async () => {
    const asked = examiner(SHEET);
    const t = backend();
    await t.mutation(async (ctx) => {
      await allowance.limit(ctx, "build", { count: BUILDS_PER_DAY });
    });
    await expect(t.action(api.exams.build, { notes: NOTES })).rejects.toThrowError(
      /free AI allowance covers\. Try again in about \d+ (minutes?|hours)/,
    );
    expect(asked).not.toHaveBeenCalled();
  });

  test("when the day's marking is used up, the answer is not saved and the exam stays open", async () => {
    const t = backend();
    const sessionId = await t.mutation(api.sessions.create, { exam: "vaccines", ownerKey: OWNER });
    await t.mutation(async (ctx) => {
      await allowance.limit(ctx, "judgement", { count: JUDGEMENTS_PER_DAY });
    });

    await expect(
      t.mutation(api.sessions.submitAnswer, {
        sessionId,
        ownerKey: OWNER,
        text: "A vaccine shows your body a harmless piece of the germ.",
        via: "typed",
      }),
    ).rejects.toThrowError("free AI allowance");

    const session = await t.query(api.sessions.get, { sessionId });
    expect(session?.status).toBe("answering");
    expect(session?.answers).toHaveLength(0);
  });
});
