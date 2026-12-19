/**
 * The parts of Sentry that src/lib/reporting.ts uses, and nothing else.
 * reporting.ts loads this file late, on its own. Naming the parts here lets
 * the build leave out the rest of Sentry (session replay, tracing, the
 * feedback widget), so visitors download much less.
 */
export {
  breadcrumbsIntegration,
  captureException,
  captureReactException,
  flush,
  getClient,
  init,
} from "@sentry/react";
