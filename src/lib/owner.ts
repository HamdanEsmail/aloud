/**
 * Aloud has no accounts. When you start a session, your browser makes up a
 * long random key and remembers it. The server stores the same key with the
 * session and only accepts answers that come with it. Anyone else who opens
 * the link can watch, but cannot answer for you.
 */

const PREFIX = "aloud:key:";

export function newOwnerKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function rememberOwnerKey(sessionId: string, key: string): void {
  try {
    localStorage.setItem(PREFIX + sessionId, key);
  } catch {
    // Private browsing can block storage. The session still works in this tab.
    memory.set(sessionId, key);
  }
}

export function ownerKeyFor(sessionId: string): string | null {
  try {
    return localStorage.getItem(PREFIX + sessionId) ?? memory.get(sessionId) ?? null;
  } catch {
    return memory.get(sessionId) ?? null;
  }
}

const memory = new Map<string, string>();
