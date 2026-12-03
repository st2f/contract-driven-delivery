import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Pact's http-proxy dependency still calls util._extend.
    execArgv: ["--disable-warning=DEP0060"],
    env: { PACT_DO_NOT_TRACK: "true" },
  },
});
