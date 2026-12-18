/**
 * Text helpers shared by the server (judging) and the tests.
 * Everything in this file is a pure function: text in, result out.
 */

export type Token = {
  /** The word in a comparable form: lowercase, no accents, no apostrophes. */
  norm: string;
  /** Where the word starts in the original text. */
  start: number;
  /** Where the word ends in the original text (exclusive). */
  end: number;
};

// A word is a run of letters, digits and accent marks, optionally joined by
// apostrophes ("don't"). Marks are included so that a word written with them,
// such as Arabic with vowel signs, stays one word.
const WORD = /[\p{L}\p{N}\p{M}]+(?:['’`][\p{L}\p{N}\p{M}]+)*/gu;

/** Makes two spellings of the same spoken word compare equal. */
export function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "") // accents, Arabic vowel marks
    .replace(/['’`]/g, "");
}

/** Splits text into words, remembering where each one sits in the original. */
export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(WORD)) {
    const norm = normalizeWord(match[0]);
    const start = match.index ?? 0;
    if (norm) tokens.push({ norm, start, end: start + match[0].length });
  }
  return tokens;
}

/** Just the comparable words, for callers that do not need positions. */
export function words(text: string): string[] {
  return tokenize(text).map((token) => token.norm);
}

const formsCache = new Map<string, string[]>();

/**
 * The word plus its likely base forms: "pushes" gives "push", "running" gives
 * "run", "memories" gives "memory". English endings only.
 */
function baseForms(word: string): string[] {
  const cached = formsCache.get(word);
  if (cached) return cached;

  const forms = new Set([word]);
  const add = (form: string) => {
    if (form.length >= 3) forms.add(form);
  };
  if (word.endsWith("ies")) add(word.slice(0, -3) + "y");
  for (const ending of ["es", "s", "ed", "d", "ing", "ly"]) {
    if (!word.endsWith(ending)) continue;
    const base = word.slice(0, -ending.length);
    add(base);
    if ((ending === "ed" || ending === "ing") && base.length >= 3) {
      add(base + "e"); // changing -> change
      if (base[base.length - 1] === base[base.length - 2]) add(base.slice(0, -1)); // running -> run
    }
  }

  const result = [...forms];
  if (formsCache.size > 5000) formsCache.clear();
  formsCache.set(word, result);
  return result;
}

/**
 * True when two words are the same word in different forms, such as "push"
 * and "pushes", or "subscribe" and "subscription".
 *
 * Short words must share a base form. Longer words may also match when they
 * share most of their beginning. This is cruder than a real stemmer, but it
 * only feeds the live "warming" hint and never the final verdict.
 */
export function sameWordFamily(a: string, b: string): boolean {
  if (a === b) return true;
  const formsOfB = baseForms(b);
  if (baseForms(a).some((form) => formsOfB.includes(form))) return true;

  const shorter = Math.min(a.length, b.length);
  if (shorter < 6) return false;
  let shared = 0;
  while (shared < shorter && a[shared] === b[shared]) shared++;
  return shared >= Math.ceil(shorter * 0.75);
}
