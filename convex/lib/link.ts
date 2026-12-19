import { MAX_NOTES_CHARS, MIN_NOTES_CHARS } from "./limits";

/**
 * Exams made from a web page.
 *
 * A learner can paste a link instead of notes. The page is read by Firecrawl,
 * a service that turns a web page into clean text, and that text then goes
 * through exactly the same path as pasted notes: every idea must still point
 * at a passage found word for word in it.
 *
 * Everything here is plain code with no database, so the home page can use
 * the address rules too, and the tests can check each step on its own.
 */

/** Longer addresses are almost always tracking junk, or not an address at all. */
export const MAX_LINK_CHARS = 2000;

/** Firecrawl gives up on the page after this long. */
export const PAGE_TIMEOUT_MS = 30_000;

/** Our own patience is a little longer, so Firecrawl's answer arrives first. */
const FETCH_TIMEOUT_MS = PAGE_TIMEOUT_MS + 5_000;

const PRIVATE_ENDINGS = [".local", ".internal", ".localhost", ".test"];

export type LinkCheck = { ok: true; url: string; host: string } | { ok: false; message: string };

/**
 * True when the text is nothing but one web address, so the notes box should
 * treat it as a link. Anything with a space in it is notes.
 */
export function isLink(text: string): boolean {
  const trimmed = text.trim();
  return /^https?:\/\/\S+$/i.test(trimmed);
}

/** Checks a pasted address and tidies it, or says kindly why it can't be read. */
export function checkLink(raw: string): LinkCheck {
  const text = raw.trim();
  if (text.length > MAX_LINK_CHARS) {
    return {
      ok: false,
      message: `That link is too long to read. Links up to ${MAX_LINK_CHARS.toLocaleString("en")} characters work, or paste the text instead.`,
    };
  }

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return {
      ok: false,
      message: "That doesn't look like a web address. Check it, or paste the text instead.",
    };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return {
      ok: false,
      message: "Only web pages work here, so the link should start with https://.",
    };
  }
  if (url.username || url.password) {
    return {
      ok: false,
      message:
        "That link has a username or password in it. Take those out, or paste the text instead.",
    };
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const bareIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[") || host.includes(":");
  if (bareIp) {
    return {
      ok: false,
      message:
        "That link points at a bare IP address. Use the site's name instead, or paste the text.",
    };
  }
  if (host === "localhost" || PRIVATE_ENDINGS.some((ending) => host.endsWith(ending))) {
    return {
      ok: false,
      message:
        "That link points at a private computer, which Aloud can't reach. Paste the text instead.",
    };
  }
  if (!host.includes(".")) {
    return {
      ok: false,
      message:
        "That address is missing its ending, like .com or .org. Check it, or paste the text instead.",
    };
  }

  url.hash = "";
  return { ok: true, url: url.toString(), host };
}

/** The host name alone, for showing and for logs: a full address can carry private tokens. */
export function hostOf(address: string): string {
  try {
    return new URL(address).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

// ---------------------------------------------------------------------------
// Turning the page's markdown into plain text.
// ---------------------------------------------------------------------------

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
};

/** One markdown link, [text](address "title"), with its text captured. */
const LINK = String.raw`\[((?:\\.|[^\]\\])*)\]\((?:[^()\s]|\([^()]*\))*(?:\s+"[^"]*")?\)`;

/**
 * Only this much of the page's raw markdown is cleaned. A page can run to
 * hundreds of thousands of characters while one exam takes 8,000, and there
 * is no point cleaning text that will be thrown away.
 */
export const MAX_RAW_CHARS = 60_000;

/** Keeps the first part of a very long page, cut at a line break so no mark is split. */
export function capMarkdown(markdown: string): { markdown: string; cut: boolean } {
  if (markdown.length <= MAX_RAW_CHARS) return { markdown, cut: false };
  const head = markdown.slice(0, MAX_RAW_CHARS);
  const end = head.lastIndexOf("\n");
  return { markdown: end > 0 ? head.slice(0, end) : head, cut: true };
}

/**
 * Firecrawl returns markdown. Its marks (links, stars, pipes) would get in
 * the way of finding passages word for word, so they are taken out and only
 * the words people read on the page are kept.
 */
export function markdownToText(markdown: string): string {
  let text = markdown.replace(/\r\n?/g, "\n");

  // Code fences go, the code inside stays.
  text = text.replace(/^\s*(```|~~~).*$/gm, "");
  // Images, including images wrapped in a link.
  text = text.replace(/!\[(?:\\.|[^\]\\])*\]\((?:[^()\s]|\([^()]*\))*(?:\s+"[^"]*")?\)/g, "");
  // Menus, language lists and tables of contents: lines that hold nothing but
  // one link, with or without a bullet or number in front. A line with words
  // around its link is a real sentence and stays.
  text = text.replace(new RegExp(`^[ \\t]*(?:(?:[-*+]|\\d+[.)])[ \\t]+)?${LINK}[ \\t]*$`, "gm"), "");
  // "[edit]" links beside headings.
  text = text.replace(/\[edit\]\((?:[^()\s]|\([^()]*\))*(?:\s+"[^"]*")?\)/gi, "");
  // Links keep their words: [text](address "title") becomes text.
  text = text.replace(new RegExp(LINK, "g"), "$1");
  // Reference-style link definitions, like [1]: https://...
  text = text.replace(/^\s*\[[^\]]+\]:\s+\S+.*$/gm, "");
  // HTML tags, and the few entities pages commonly leave behind.
  text = text.replace(/<[^>\n]+>/g, "");
  text = text.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (entity) => ENTITIES[entity] ?? entity);
  // Backslash escapes: \[ becomes [.
  text = text.replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, "$1");
  // Numbered citation marks like [1] or [12], which sit in the middle of sentences.
  text = text.replace(/\[\d{1,3}\]/g, "");

  const lines: string[] = [];
  for (let row of text.split("\n")) {
    // Table rows lose their pipes, and the dashed line under a table header goes.
    if (/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(row)) continue;
    if (/^\s*\|.*\|\s*$/.test(row)) row = row.replace(/\|/g, "  ");
    // Lines that are only a rule (---, ***, ===) carry no words.
    if (/^\s*([-*_=])(\s*\1){2,}\s*$/.test(row)) continue;
    row = row
      .replace(/^\s*#{1,6}\s+/, "") // heading marks
      .replace(/\s+#+\s*$/, "")
      .replace(/^\s*>\s?/, "") // quote marks
      .replace(/^(\s*)[*+]\s+/, "$1- "); // a star bullet would look like emphasis
    lines.push(row);
  }
  text = lines.join("\n");

  // Emphasis: **bold**, __bold__, *italic*, _italic_, ~~struck~~, `code`.
  text = text.replace(/(\*\*|__|~~)(?=\S)([\s\S]*?\S)\1/g, "$2");
  text = text.replace(/(^|[^\p{L}\p{N}*])\*(?=\S)([^*\n]*?\S)\*(?![\p{L}\p{N}])/gu, "$1$2");
  text = text.replace(/(^|[^\p{L}\p{N}_])_(?=\S)([^_\n]*?\S)_(?![\p{L}\p{N}])/gu, "$1$2");
  text = text.replace(/`/g, "");

  return text
    .split("\n")
    .map((row) => row.replace(/[ \t\u00a0]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type FittedText = { ok: true; text: string; cut: boolean } | { ok: false; message: string };

/**
 * Makes the page's text fit one exam. A long page keeps its first part, cut
 * at a paragraph break so no passage is left half-finished.
 */
export function fitPageText(text: string): FittedText {
  const trimmed = text.trim();
  if (trimmed.length < MIN_NOTES_CHARS) {
    return { ok: false, message: pageProblemMessage("too-little") };
  }
  if (trimmed.length <= MAX_NOTES_CHARS) return { ok: true, text: trimmed, cut: false };

  const head = trimmed.slice(0, MAX_NOTES_CHARS);
  let end = head.lastIndexOf("\n\n");
  // No paragraph break in a sensible place: settle for the end of a line, then of a word.
  if (end < MIN_NOTES_CHARS) end = head.lastIndexOf("\n");
  if (end < MIN_NOTES_CHARS) end = head.lastIndexOf(" ");
  if (end < MIN_NOTES_CHARS) end = MAX_NOTES_CHARS;
  return { ok: true, text: head.slice(0, end).trim(), cut: true };
}

// ---------------------------------------------------------------------------
// Asking Firecrawl for the page.
// ---------------------------------------------------------------------------

/** Why a page could not be read. Each has its own message below. */
export type PageProblem =
  | "no-key" // Firecrawl's key is not set on the server
  | "bad-key" // Firecrawl refused the key
  | "used-up" // the month's free pages are spent (402)
  | "busy" // too many requests right now (429)
  | "slow" // timed out
  | "broken" // Firecrawl had a server error, or replied with something unreadable
  | "refused" // Firecrawl would not read this address (400, 403)
  | "page-error" // the page itself answered with an error, like 404
  | "too-little"; // the page had too few words

/** What the learner is told for each problem. Always ends with what to do next. */
export function pageProblemMessage(problem: PageProblem, pageStatus?: number): string {
  switch (problem) {
    case "no-key":
    case "bad-key":
      return "Reading web pages isn't switched on right now. Copy the text from the page and paste it here instead.";
    case "used-up":
      return "Aloud has read all the web pages it can this month. Copy the text from the page and paste it here instead.";
    case "busy":
      return "Lots of pages are being read right now. Give it a minute and try again, or paste the text instead.";
    case "slow":
      return "That page took too long to read. Try again in a moment, or paste the text instead.";
    case "broken":
      return "Something went wrong while reading that page. Try again in a moment, or paste the text instead.";
    case "refused":
      return "That page couldn't be read. Some sites don't allow it. Copy the text and paste it here instead.";
    case "page-error":
      if (pageStatus === 404 || pageStatus === 410) {
        return "That page says it doesn't exist. Check the link, or paste the text instead.";
      }
      if (pageStatus === 401 || pageStatus === 403) {
        return "That page is behind a login or keeps readers out. Copy the text and paste it here instead.";
      }
      return `That page answered with an error${pageStatus ? ` (${pageStatus})` : ""}. Check the link, or paste the text instead.`;
    case "too-little":
      return "That page didn't have enough readable text to test you on. Some pages only show their words after they load, so copy the text and paste it here instead.";
  }
}

/** Which problem an error reply from Firecrawl means. */
export function problemFromStatus(status: number): PageProblem {
  if (status === 401) return "bad-key";
  if (status === 402) return "used-up";
  if (status === 429) return "busy";
  if (status === 408 || status === 504) return "slow";
  if (status === 400 || status === 403 || status === 404 || status === 422) return "refused";
  return "broken";
}

export type PageResult =
  | { ok: true; markdown: string; title: string }
  | { ok: false; problem: PageProblem; status?: number; pageStatus?: number };

/**
 * Reads one page through Firecrawl's scrape endpoint. One page costs one
 * credit. Never throws: every way it can go wrong comes back as a problem.
 */
export async function readPage(url: string, apiKey: string): Promise<PageResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        formats: ["markdown"],
        onlyMainContent: true,
        timeout: PAGE_TIMEOUT_MS,
      }),
      signal: controller.signal,
    });
    if (!response.ok)
      return { ok: false, problem: problemFromStatus(response.status), status: response.status };

    const body = (await response.json()) as {
      success?: unknown;
      data?: { markdown?: unknown; metadata?: { title?: unknown; statusCode?: unknown } };
    };
    if (body.success === false || !body.data)
      return { ok: false, problem: "broken", status: response.status };

    const metadata = body.data.metadata ?? {};
    const pageStatus = typeof metadata.statusCode === "number" ? metadata.statusCode : undefined;
    if (pageStatus !== undefined && pageStatus >= 400) {
      return { ok: false, problem: "page-error", status: response.status, pageStatus };
    }
    const markdown = typeof body.data.markdown === "string" ? body.data.markdown : "";
    // Some sites send the title as a list.
    const rawTitle: unknown = Array.isArray(metadata.title) ? metadata.title[0] : metadata.title;
    const title =
      typeof rawTitle === "string" ? rawTitle.replace(/\s+/g, " ").trim().slice(0, 160) : "";
    return { ok: true, markdown, title };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return { ok: false, problem: aborted ? "slow" : "broken" };
  } finally {
    clearTimeout(timer);
  }
}

export type PageText =
  | { ok: true; text: string; title: string; cut: boolean }
  | { ok: false; problem: PageProblem; message: string; status?: number; pageStatus?: number };

/** The whole trip: read the page, turn it into plain text, and fit it to one exam. */
export async function readPageText(url: string, apiKey: string): Promise<PageText> {
  const page = await readPage(url, apiKey);
  if (!page.ok) return { ...page, message: pageProblemMessage(page.problem, page.pageStatus) };

  const capped = capMarkdown(page.markdown);
  const fitted = fitPageText(markdownToText(capped.markdown));
  if (!fitted.ok) return { ok: false, problem: "too-little", message: fitted.message };
  return { ok: true, text: fitted.text, title: page.title, cut: fitted.cut || capped.cut };
}
