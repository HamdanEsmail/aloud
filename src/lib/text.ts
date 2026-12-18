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
