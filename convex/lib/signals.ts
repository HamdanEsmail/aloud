import { sameWordFamily, words } from "./text";

/**
 * The fast loop.
 *
 * While someone is still talking we cannot wait for the AI judge, so each idea
 * has a few "signal" words. Hearing them makes the idea glow as "warming up".
 * This is only a hint that the topic came up. It never counts as proof: that
 * needs the judge and a checked quote. The same matcher is the baseline the
 * benchmark compares the judge against.
 */

export type SignalSource = { id: string; signals: string[] };

/** True when `phrase` appears in `text`, in order, allowing different word forms. */
function containsPhrase(text: string[], phrase: string[]): boolean {
  if (phrase.length === 0 || phrase.length > text.length) return false;
  for (let i = 0; i + phrase.length <= text.length; i++) {
    let j = 0;
    while (j < phrase.length && sameWordFamily(text[i + j], phrase[j])) j++;
    if (j === phrase.length) return true;
  }
  return false;
}

/**
 * A single word can show up by accident, so one word alone is not enough.
 * A multi-word phrase counts double because it is much harder to say by chance.
 */
export function signalStrength(signals: string[], textWords: string[]): number {
  let strength = 0;
  for (const signal of signals) {
    const phrase = words(signal);
    if (containsPhrase(textWords, phrase)) strength += phrase.length > 1 ? 2 : 1;
  }
  return strength;
}

export function isWarm(signals: string[], textWords: string[]): boolean {
  const needed = signals.length === 1 ? 1 : 2;
  return signalStrength(signals, textWords) >= needed;
}

/** The ids of every idea whose signal words have been heard in `text`. */
export function warmIds(sources: SignalSource[], text: string): string[] {
  const textWords = words(text);
  return sources
    .filter((source) => isWarm(source.signals, textWords))
    .map((source) => source.id);
}
