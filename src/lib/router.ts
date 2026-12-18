import { useSyncExternalStore } from "react";

/**
 * A very small router. Aloud has three kinds of page, so a library would be
 * more code than the problem. The address bar is the single source of truth.
 */

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

/** The current path, such as "/" or "/s/abc". Re-renders when it changes. */
export function usePath(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

/** Goes to another page without reloading the site. */
export function navigate(to: string): void {
  if (to !== window.location.pathname) window.history.pushState(null, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0 });
}
