import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts"], environment: "node", env: { CINC_DISABLE_FHIR: "1", PGLITE_DIR: "memory://", DATABASE_URL: "" }, testTimeout: 30000, hookTimeout: 30000 },
});
