import { tokenize } from "./text";

/**
 * Evidence checking.
 *
 * The AI judge must back every verdict with a quote. Language models sometimes
 * invent quotes, so nothing the judge says is trusted until the quoted words
 * are found, in order and unbroken, in what the learner actually said.
 */

/** A quote shorter than this proves nothing ("it is the"). */
export const MIN_QUOTE_WORDS = 4;

export type QuoteMatch = {
  /** Which answer the words came from (0 is the first answer). */
  turn: number;
  /** Character positions inside that answer. */
  start: number;
  end: number;
  /** The learner's own words, cut from the transcript rather than from the judge. */
  text: string;
};

/**
 * Looks for the quote inside one answer. Case, punctuation and accents are
 * ignored; the words themselves and their order are not.
 */
export function findQuote(
  answer: string,
  quote: string,
  minWords: number = MIN_QUOTE_WORDS,
): Omit<QuoteMatch, "turn"> | null {
  const haystack = tokenize(answer);
  const needle = tokenize(quote);
  if (needle.length < minWords || needle.length > haystack.length) return null;

  for (let i = 0; i + needle.length <= haystack.length; i++) {
    let j = 0;
    while (j < needle.length && haystack[i + j].norm === needle[j].norm) j++;
    if (j === needle.length) {
      const start = haystack[i].start;
      const end = haystack[i + needle.length - 1].end;
      return { start, end, text: answer.slice(start, end) };
    }
  }
  return null;
}

/**
 * Looks for the quote in each answer separately, newest first, so a quote can
 * never be stitched together from the end of one answer and the start of the
 * next.
 */
export function findQuoteInAnswers(
  answers: string[],
  quote: string,
  minWords: number = MIN_QUOTE_WORDS,
): QuoteMatch | null {
  for (let turn = answers.length - 1; turn >= 0; turn--) {
    const match = findQuote(answers[turn], quote, minWords);
    if (match) return { turn, ...match };
  }
  return null;
}
