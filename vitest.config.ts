import { defineConfig } from "vitest/config";

// Tests live in tests/ so they are never bundled into the deployed backend.
// "edge-runtime" is a stand-in for the environment Convex functions run in.
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "edge-runtime",
  },
});
