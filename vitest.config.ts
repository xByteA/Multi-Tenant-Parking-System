import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@parking/config": fileURLToPath(
        new URL("./libs/config/src/index.ts", import.meta.url),
      ),
      "@parking/grpc-kit": fileURLToPath(
        new URL("./libs/grpc-kit/src/index.ts", import.meta.url),
      ),
      "@parking/logger": fileURLToPath(
        new URL("./libs/logger/src/index.ts", import.meta.url),
      ),
      "@parking/proto-gen": fileURLToPath(
        new URL("./proto-gen/src/index.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: [
      "libs/**/*.test.ts",
      "services/**/*.test.ts",
      "frontend/src/**/*.test.ts",
      "frontend/src/**/*.test.tsx",
    ],
  }
});
