/**
 * Aloud has no accounts. When you start a session, your browser makes up a
 * long random key and remembers it. The server stores the same key with the
 * session and only accepts answers that come with it. Anyone else who opens
 * the link can watch, but cannot answer for you.
 *
 * The same memory gives you the "your exams" list: it is simply the sessions
 * this browser holds a key for.
 */

const PREFIX = "aloud:key:";
/** The ids of the sessions started here, newest first. */
const ORDER = "aloud:sessions";
const KEPT = 30;

export function newOwnerKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function readOrder(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(ORDER) ?? "[]");
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function rememberOwnerKey(sessionId: string, key: string): void {
  memory.set(sessionId, key);
  try {
    localStorage.setItem(PREFIX + sessionId, key);
    const order = [sessionId, ...readOrder().filter((id) => id !== sessionId)];
    localStorage.setItem(ORDER, JSON.stringify(order.slice(0, KEPT)));
  } catch {
    // Private browsing can block storage. The session still works in this tab.
  }
}

export function ownerKeyFor(sessionId: string): string | null {
  try {
    return localStorage.getItem(PREFIX + sessionId) ?? memory.get(sessionId) ?? null;
  } catch {
    return memory.get(sessionId) ?? null;
  }
}

/** The sessions this browser started, newest first where the order is known. */
export function rememberedSessionIds(): string[] {
  const ids = new Set<string>([...memory.keys()].reverse());
  for (const id of readOrder()) ids.add(id);
  try {
    // Sessions from before the order was kept are found by their keys.
    for (let index = 0; index < localStorage.length; index++) {
      const name = localStorage.key(index);
      if (name?.startsWith(PREFIX)) ids.add(name.slice(PREFIX.length));
    }
  } catch {
    // Storage is blocked, so only this tab's sessions are known.
  }
  return [...ids].slice(0, KEPT);
}

const memory = new Map<string, string>();
