import type { Breadcrumb, Event } from "@sentry/react";

/**
 * Cleans error reports before they leave the browser, so a report never
 * carries a learner's words or the transcriber's one-minute token.
 *
 * These are plain functions with no Sentry code in them, so the tests can
 * check them directly. src/lib/reporting.ts hands them to Sentry.
 */

/** A web or WebSocket address that has a "?..." or "#..." part. */
const ADDRESS_WITH_EXTRAS = /\b((?:https?|wss?):\/\/[^\s?#"'<>`]+)[?#][^\s"'<>`]*/gi;

/** "token=..." (also "access_token=..."), up to the next "&", space or quote. */
const TOKEN = /token=[^&\s"'#<>`]+/gi;

/** Breadcrumb fields that hold an address. */
const ADDRESS_FIELDS = new Set(["url", "from", "to"]);

/** The parts of a report that can hold text: the message, the error and its stack, tags, browser details. */
const TEXT_PARTS = [
  "message",
  "logentry",
  "exception",
  "threads",
  "contexts",
  "tags",
  "transaction",
  "fingerprint",
] as const satisfies readonly (keyof Event)[];

/**
 * The id in an exam (/e/...) or sitting (/s/...) page address. A sitting's
 * link is a key: whoever holds it can watch the sitting and read the
 * learner's words. Convex ids are 32 letters and digits; asking for 16 or
 * more keeps ordinary paths such as /src/lib/... untouched.
 */
const PAGE_ID = /(\/[se]\/)[a-z0-9]{16,}/g;

/** The longest error message a report keeps. */
const MAX_MESSAGE = 300;

/** Swaps exam and sitting ids for "[id]". */
function hideIds(text: string): string {
  return text.replace(PAGE_ID, "$1[id]");
}

/** Drops everything from the first "?" or "#" (the query string and fragment), and hides page ids. */
export function scrubAddress(address: string): string {
  const cut = address.search(/[?#]/);
  return hideIds(cut === -1 ? address : address.slice(0, cut));
}

/** Removes the extras and page ids from any address quoted in the text, and any token. */
export function scrubText(text: string): string {
  return hideIds(text.replace(ADDRESS_WITH_EXTRAS, "$1").replace(TOKEN, "token=[removed]"));
}

/**
 * Shortens an error message before it is reported.
 *
 * An error from a backend call starts "[CONVEX M(exams:build)]" and then
 * carries the server's own text, which on a development backend can quote
 * what the function was given (an answer, notes). Only the function's name,
 * the request id and the words "Server Error" are kept; the full text stays
 * in Convex's logs, findable by the request id.
 *
 * Anything else is cut to 300 characters.
 */
export function trimMessage(text: string): string {
  let short = text;
  if (short.startsWith("[CONVEX ")) {
    const first = short.split("\n", 1)[0] ?? "";
    const parts = [
      /^\[CONVEX [^\]]*\]/.exec(first)?.[0] ?? "[CONVEX]",
      /\[Request ID: [^\]]*\]/.exec(first)?.[0],
      /\bServer Error\b/.test(first) ? "Server Error" : undefined,
    ];
    short = parts.filter((part) => part !== undefined).join(" ");
  }
  return short.length > MAX_MESSAGE ? `${short.slice(0, MAX_MESSAGE - 1)}…` : short;
}

/** Runs scrubText over every piece of text inside a value, however deep. */
function scrubDeep(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return scrubText(value);
  if (depth > 12 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => scrubDeep(item, depth + 1));
  const clean: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) clean[key] = scrubDeep(item, depth + 1);
  return clean;
}

/**
 * Decides what happens to one breadcrumb (an entry in the trail of recent
 * events). Console lines and clicks or key presses are dropped outright,
 * because either can contain what the learner said or typed. Requests and
 * page changes stay, with their addresses cut back.
 */
export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  const category = breadcrumb.category ?? "";
  if (category === "console" || category.startsWith("ui.")) return null;
  if (breadcrumb.type === "ui") return null;

  const clean: Breadcrumb = { ...breadcrumb };
  // Sentry's own breadcrumbs can quote an earlier error's message.
  if (clean.message !== undefined) clean.message = trimMessage(scrubText(clean.message));
  if (clean.data) {
    const data: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(clean.data)) {
      // Sentry keeps the query and fragment in fields of their own.
      if (/query|fragment/i.test(key)) continue;
      data[key] =
        typeof value === "string" && ADDRESS_FIELDS.has(key)
          ? scrubText(scrubAddress(value))
          : scrubDeep(value);
    }
    clean.data = data;
  }
  return clean;
}

/**
 * Cleans a whole error report just before it is sent: no user, no extra
 * data, no time zone, addresses without their extras or page ids, no tokens
 * anywhere, short error messages, and only the browser's name from the
 * request headers.
 */
export function scrubEvent<E extends Event>(event: E): E {
  const clean: E = { ...event };
  delete clean.user;
  delete clean.extra;

  if (clean.request) {
    const userAgent = clean.request.headers?.["User-Agent"];
    clean.request = {
      ...(clean.request.url !== undefined && { url: scrubAddress(clean.request.url) }),
      ...(clean.request.method !== undefined && { method: clean.request.method }),
      ...(userAgent !== undefined && { headers: { "User-Agent": userAgent } }),
    };
  }

  if (clean.breadcrumbs) {
    clean.breadcrumbs = clean.breadcrumbs
      .map(scrubBreadcrumb)
      .filter((crumb): crumb is Breadcrumb => crumb !== null);
  }

  // A last pass over all the text left. Sentry's own bookkeeping on the event
  // is left alone.
  for (const key of TEXT_PARTS) {
    if (clean[key] !== undefined) (clean as Record<string, unknown>)[key] = scrubDeep(clean[key]);
  }

  // The visitor's time zone is a rough location, so it never goes.
  if (clean.contexts?.culture) {
    const { culture: _culture, ...rest } = clean.contexts;
    clean.contexts = rest;
  }

  // Error messages, including the causes linked to an error, kept short.
  if (clean.message !== undefined) clean.message = trimMessage(clean.message);
  if (clean.logentry?.message !== undefined) {
    clean.logentry = { ...clean.logentry, message: trimMessage(clean.logentry.message) };
  }
  if (clean.exception?.values) {
    clean.exception = {
      ...clean.exception,
      values: clean.exception.values.map((one) =>
        one.value === undefined ? one : { ...one, value: trimMessage(one.value) },
      ),
    };
  }
  return clean;
}
