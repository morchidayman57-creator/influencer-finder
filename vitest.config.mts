import path from "node:path";
import { defineConfig } from "vitest/config";

const resolve = {
  alias: {
    "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only.ts"),
    "@messages": path.resolve(import.meta.dirname, "messages"),
    "@": path.resolve(import.meta.dirname, "src"),
  },
};

export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      // Needs a running local Supabase: npm run db:start && npm run env:local
      { resolve, test: { name: "integration", include: ["tests/integration/**/*.test.ts"], setupFiles: ["tests/integration/env.ts"], testTimeout: 20_000, hookTimeout: 30_000, maxWorkers: 3 } },
    ],
  },
});
