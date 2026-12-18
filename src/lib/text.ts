/**
 * The examiner's short notes arrive however the AI wrote them, often without
 * a capital letter or a full stop. This makes them read as a sentence.
 */
export function asSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  const capitalised = trimmed[0].toUpperCase() + trimmed.slice(1);
  return /[.!?…]$/.test(capitalised) ? capitalised : `${capitalised}.`;
}

/** How an answer was given, pencilled in above it: "out loud, 0:42" or "typed". */
export function howGiven(answer: { via: "voice" | "typed"; durationMs: number | null }): string {
  if (answer.via === "typed") return "typed";
  if (!answer.durationMs) return "out loud";
  const seconds = Math.round(answer.durationMs / 1000);
  return `out loud, ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
