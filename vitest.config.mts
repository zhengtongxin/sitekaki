import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL("./", import.meta.url));
const resolve = {
  alias: [
    { find: /^server-only$/, replacement: fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)) },
    { find: /^@\//, replacement: root },
  ],
};

export default defineConfig({
  test: {
    // Two projects: the existing lib/API tests stay in node; component tests run in jsdom.
    projects: [
      { resolve, test: { name: "node", environment: "node", include: ["tests/**/*.test.ts"], exclude: ["tests/components/**"] } },
      {
        resolve,
        // CSS imports from components need no option: vitest already replaces plain .css files with an empty module.
        test: {
          name: "components",
          environment: "jsdom",
          include: ["tests/components/**/*.test.{ts,tsx}"],
          setupFiles: ["tests/setup.ts"],
          // One shared jsdom for all component files: starting a fresh one per file costs ~1s each. Tests clean up after themselves (tests/setup.ts).
          isolate: false,
        },
      },
    ],
  },
});
