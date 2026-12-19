import type { ConvexReactClient } from "convex/react";
import { api } from "../../convex/_generated/api";
import { scrubBreadcrumb, scrubEvent } from "./scrub";

/**
 * Error reports. When something breaks in a visitor's browser, a report goes
 * to Sentry (a service that collects errors), so the builder can see what
 * broke on devices they can't see. Reports are cleaned first (see scrub.ts):
 * they never carry the learner's words, audio or the transcriber's token.
 *
 * Sentry is only downloaded once the backend says where reports go, so the
 * page never waits for it. Until then, and if no address is set, report()
 * does nothing. This is the only file that loads Sentry (through sentry.ts).
 */

type Sentry = typeof import("./sentry");

/** The message of the error sent by window.__aloudTestReport(). */
const TEST_MESSAGE = "Aloud test error (sent on purpose)";

let sentry: Sentry | null = null;
let starting = false;

declare global {
  interface Window {
    /** Sends one test error and resolves to true if Sentry accepted it. For the builder, from the console. */
    __aloudTestReport?: () => Promise<boolean>;
  }
}

/** Asks the backend where reports go and, if it says, loads Sentry. Call once. */
export function startReporting(convex: ConvexReactClient): void {
  if (starting) return;
  starting = true;
  void (async () => {
    try {
      const dsn = await convex.query(api.reporting.address, {});
      if (!dsn) return;
      const loaded = await import("./sentry");
      loaded.init({
        dsn,
        environment: import.meta.env.DEV ? "local" : window.location.hostname,
        // Never fill in who the visitor is, and tell Sentry not to work out
        // their IP address either.
        dataCollection: {
          userInfo: false,
          cookies: false,
          httpHeaders: { request: { allow: ["User-Agent"] }, response: false },
          httpBodies: [],
          urlQueryParams: false,
          stackFrameVariables: false,
        },
        // Errors only: no console lines or clicks (they can hold the
        // learner's words), and no visit tracking. Requests and page changes
        // stay in the trail, cleaned by scrubBreadcrumb. No time zone either
        // (CultureContext): it is a rough location.
        integrations: (defaults) => [
          ...defaults.filter(
            (one) =>
              !["Console", "Breadcrumbs", "BrowserSession", "CultureContext"].includes(one.name),
          ),
          loaded.breadcrumbsIntegration({ dom: false }),
        ],
        sendClientReports: false,
        // Leave the app's own error messages as they are; only the report
        // gets the host name added.
        enhanceFetchErrorMessages: "report-only",
        beforeBreadcrumb: (breadcrumb) => scrubBreadcrumb(breadcrumb),
        beforeSend: (event) => scrubEvent(event),
        beforeSendLog: () => null,
        beforeSendMetric: () => null,
      });
      sentry = loaded;
      window.__aloudTestReport = () => sendTestReport(loaded);
    } catch {
      // No reports is fine: the app works the same without them.
    }
  })();
}

/** Sends an unexpected error to Sentry, once it has loaded. `where` says which part of the app caught it. */
export function report(error: unknown, where?: string): void {
  if (!sentry) return;
  sentry.captureException(error, where ? { tags: { where } } : undefined);
}

/** For createRoot's error options: reports an error React caught, with which components it was in. */
export function reportReact(where: string) {
  return (error: unknown, info: { componentStack?: string }): void => {
    if (!sentry) return;
    sentry.captureReactException(error, { componentStack: info.componentStack }, { tags: { where } });
  };
}

async function sendTestReport(loaded: Sentry): Promise<boolean> {
  const client = loaded.getClient();
  if (!client) return false;
  // Listen for Sentry's answer before sending, so it can't be missed.
  const answers = new Map<string, boolean>();
  let heard: (() => void) | undefined;
  const stop = client.on("afterSendEvent", (event, response) => {
    const status = response.statusCode ?? 0;
    if (event.event_id) answers.set(event.event_id, status >= 200 && status < 300);
    heard?.();
  });
  const id = loaded.captureException(new Error(TEST_MESSAGE), { tags: { where: "test" } });
  const accepted = new Promise<boolean>((resolve) => {
    heard = () => {
      const answer = answers.get(id);
      if (answer !== undefined) resolve(answer);
    };
    heard();
  });
  // If Sentry never answers, give up a moment after everything was sent.
  const gaveUp = loaded.flush(5000).then(() => new Promise<boolean>((r) => setTimeout(() => r(false), 1000)));
  const result = await Promise.race([accepted, gaveUp]);
  stop();
  return result;
}
