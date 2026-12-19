import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
// The four typefaces are bundled with the site, so no other company's servers
// are asked for them when a page loads.
import "@fontsource-variable/fraunces/full.css";
import "@fontsource/courier-prime/400.css";
import "@fontsource/courier-prime/700.css";
import "@fontsource-variable/caveat/wght.css";
import "@fontsource-variable/instrument-sans/wght.css";
import "./index.css";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary.tsx";
import { reportReact, startReporting } from "./lib/reporting.ts";

// The one connection to the backend. Every page shares it, and Convex uses it
// to push new data to the page the moment something changes.
const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);
// Error reports start in the background; the page doesn't wait for them.
startReporting(convex);

// React hands every error it meets to these three, and each one is reported
// once here. (The ErrorBoundary only shows the reload screen.) Setting them
// replaces React's own console messages, so two of them log the error too.
createRoot(document.getElementById("root")!, {
  onUncaughtError: (error, info) => {
    console.error("Aloud: the page hit an error", error);
    reportReact("react-uncaught")(error, info);
  },
  onCaughtError: reportReact("react-caught"),
  onRecoverableError: (error, info) => {
    console.error("Aloud: React recovered from an error", error);
    reportReact("react-recovered")(error, info);
  },
}).render(
  <StrictMode>
    <ErrorBoundary>
      <ConvexProvider client={convex}>
        <App />
      </ConvexProvider>
    </ErrorBoundary>
  </StrictMode>,
);
