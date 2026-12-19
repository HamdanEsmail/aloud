/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import { scrubAddress, scrubBreadcrumb, scrubEvent, scrubText, trimMessage } from "../src/lib/scrub";

/**
 * Error reports must never carry a learner's words or the transcriber's
 * one-minute token. These check the cleaning done before a report is sent.
 */

const SOCKET = "wss://streaming.assemblyai.com/v3/ws?token=abc&x=1";

describe("scrubAddress", () => {
  test("a WebSocket address loses its query", () => {
    expect(scrubAddress(SOCKET)).toBe("wss://streaming.assemblyai.com/v3/ws");
  });

  test("a page address loses its query and fragment", () => {
    expect(scrubAddress("https://aloud.example/exam/1?a=b#part")).toBe("https://aloud.example/exam/1");
    expect(scrubAddress("/exam/1#part")).toBe("/exam/1");
    expect(scrubAddress("/exam/1")).toBe("/exam/1");
  });
});

describe("scrubText", () => {
  test("a message quoting the WebSocket address has the token removed", () => {
    const clean = scrubText(`WebSocket connection to '${SOCKET}' failed`);
    expect(clean).not.toContain("abc");
    expect(clean).toBe("WebSocket connection to 'wss://streaming.assemblyai.com/v3/ws' failed");
  });

  test("a token outside an address is replaced too", () => {
    expect(scrubText("bad token=abc&x=1 here")).toBe("bad token=[removed]&x=1 here");
    expect(scrubText("access_token=xyz")).toBe("access_token=[removed]");
  });
});

describe("scrubBreadcrumb", () => {
  test("a console breadcrumb is dropped", () => {
    expect(scrubBreadcrumb({ category: "console", message: "the learner said hello" })).toBeNull();
  });

  test("a click breadcrumb is dropped", () => {
    expect(scrubBreadcrumb({ category: "ui.click", message: "textarea.answer" })).toBeNull();
    expect(scrubBreadcrumb({ category: "ui.input", message: "textarea.answer" })).toBeNull();
  });

  test("a fetch breadcrumb keeps its address without the query", () => {
    const crumb = scrubBreadcrumb({
      category: "fetch",
      type: "http",
      data: {
        method: "GET",
        url: "https://x.convex.cloud/api/query?token=abc&x=1",
        status_code: 200,
        "url.query": "token=abc&x=1",
        "url.fragment": "part",
      },
    });
    expect(crumb?.data).toEqual({
      method: "GET",
      url: "https://x.convex.cloud/api/query",
      status_code: 200,
    });
  });

  test("a page change keeps both addresses without their extras", () => {
    const crumb = scrubBreadcrumb({
      category: "navigation",
      data: { from: "/exam/1?a=b", to: "/session/2#top" },
    });
    expect(crumb?.data).toEqual({ from: "/exam/1", to: "/session/2" });
  });
});

describe("scrubEvent", () => {
  test("the page address loses query and fragment, and the user is gone", () => {
    const event = scrubEvent({
      user: { id: "someone", ip_address: "1.2.3.4" },
      extra: { answer: "what the learner said" },
      request: {
        url: "https://aloud.example/session/2?token=abc#notes",
        query_string: "token=abc",
        cookies: { a: "b" },
        headers: { "User-Agent": "Firefox", Referer: "https://aloud.example/?token=abc" },
      },
      exception: { values: [{ type: "Error", value: `Could not open ${SOCKET}` }] },
      breadcrumbs: [
        { category: "console", message: "the learner said hello" },
        { category: "xhr", data: { url: "/api?token=abc" } },
      ],
    });
    expect(event.user).toBeUndefined();
    expect(event.extra).toBeUndefined();
    expect(event.request).toEqual({
      url: "https://aloud.example/session/2",
      headers: { "User-Agent": "Firefox" },
    });
    expect(event.exception?.values?.[0]?.value).toBe(
      "Could not open wss://streaming.assemblyai.com/v3/ws",
    );
    expect(event.breadcrumbs).toEqual([{ category: "xhr", data: { url: "/api" } }]);
    expect(JSON.stringify(event)).not.toContain("abc");
  });
});

const SITTING = "jn77bjct4yjv0dyqerk4g4fmrx8md37k";
const EXAM = "kd7a2b9xq3m4n5p6r7s8t9v0w1y2z3ab";

describe("page ids", () => {
  test("a sitting address loses its id, query and fragment", () => {
    expect(scrubAddress(`https://x.example/s/${SITTING}?a=1#b`)).toBe("https://x.example/s/[id]");
    expect(scrubAddress(`/e/${EXAM}`)).toBe("/e/[id]");
  });

  test("a page change loses both ids", () => {
    const crumb = scrubBreadcrumb({
      category: "navigation",
      data: { from: `/e/${EXAM}`, to: `/s/${SITTING}` },
    });
    expect(crumb?.data).toEqual({ from: "/e/[id]", to: "/s/[id]" });
  });

  test("a message quoting a sitting address loses the id", () => {
    expect(scrubText(`Failed on https://x.example/s/${SITTING} today`)).toBe(
      "Failed on https://x.example/s/[id] today",
    );
  });

  test("ordinary paths are untouched", () => {
    const file = "http://localhost:5173/src/lib/reporting.ts";
    expect(scrubAddress(file)).toBe(file);
    expect(scrubText(`at ${file}:12:3`)).toBe(`at ${file}:12:3`);
  });
});

describe("trimMessage", () => {
  test("a development-style backend error keeps only its first line", () => {
    const dev =
      "[CONVEX M(sessions:submitAnswer)] [Request ID: 1a2b3c4d5e6f7a8b] Server Error\n" +
      "ArgumentValidationError: Value does not match validator.\nValue: \"the learner's answer\"\n  Called by client";
    expect(trimMessage(dev)).toBe(
      "[CONVEX M(sessions:submitAnswer)] [Request ID: 1a2b3c4d5e6f7a8b] Server Error",
    );
  });

  test("a production-style backend error only loses the 'Called by client' line", () => {
    const prod = "[CONVEX A(exams:build)] [Request ID: 9f8e7d6c5b4a3f2e] Server Error";
    expect(trimMessage(`${prod}\n  Called by client`)).toBe(prod);
  });

  test("server text on the first line is dropped too", () => {
    expect(
      trimMessage("[CONVEX Q(exams:get)] [Request ID: abc] Uncaught Error: notes say hello\n  Called by client"),
    ).toBe("[CONVEX Q(exams:get)] [Request ID: abc]");
  });

  test("a long message is cut to 300 characters", () => {
    const cut = trimMessage("x".repeat(2000));
    expect(cut).toHaveLength(300);
    expect(cut.endsWith("…")).toBe(true);
  });

  test("a short ordinary message is unchanged", () => {
    expect(trimMessage("Failed to fetch")).toBe("Failed to fetch");
  });

  test("every exception value is trimmed, linked causes included", () => {
    const event = scrubEvent({
      message: "y".repeat(500),
      exception: {
        values: [
          { type: "Error", value: "[CONVEX M(a:b)] [Request ID: r1] Server Error\nsecret detail" },
          { type: "Error", value: "[CONVEX A(c:d)] [Request ID: r2] Server Error\nmore detail" },
        ],
      },
    });
    expect(event.message).toHaveLength(300);
    expect(event.exception?.values?.map((one) => one.value)).toEqual([
      "[CONVEX M(a:b)] [Request ID: r1] Server Error",
      "[CONVEX A(c:d)] [Request ID: r2] Server Error",
    ]);
  });
});

describe("time zone", () => {
  test("the culture context is removed, other context stays", () => {
    const event = scrubEvent({
      contexts: {
        culture: { timezone: "Asia/Dubai", locale: "en-US", calendar: "gregory" },
        browser: { name: "Firefox" },
      },
    });
    expect(event.contexts).toEqual({ browser: { name: "Firefox" } });
  });
});

describe("reporting.address", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("is null when no address is set", async () => {
    vi.stubEnv("SENTRY_DSN", "");
    const t = convexTest(schema, import.meta.glob("../convex/**/*.ts"));
    expect(await t.query(api.reporting.address, {})).toBeNull();
  });
});
