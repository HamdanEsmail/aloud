/**
 * Numbers the server enforces and the page displays. They live in one place
 * so the two can never drift apart.
 */

/** How many answers one exam can have: the opening answer plus follow-ups. */
export const MAX_ROUNDS = 3;

/** An answer shorter than this gives the examiner nothing to check. */
export const MIN_ANSWER_WORDS = 5;

/** About three minutes of speech. */
export const MAX_ANSWER_CHARS = 3000;

/** The longest one spoken answer can run, so a forgotten microphone stops itself. */
export const MAX_SPEAKING_SECONDS = 120;

/** Word timings kept per answer, for replays. */
export const MAX_TIMED_WORDS = 600;

/** If the examiner has not replied after this long, the learner is offered a retry. */
export const JUDGE_PATIENCE_MS = 120_000;
