import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest(async () => {
      const migrations = await readD1Migrations(path.join(import.meta.dirname, "migrations"));
      return {
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            ENVIRONMENT: "development",
            VAPID_PUBLIC_KEY:
              "BLBbH8FZPqSmViDC5XTMPjtQ4JpJa-HKuUu1f_GbA8DBtwpQZcoVfKELRVIHCAFR13-QSj44mT-Lui0XAAFjZD0",
            VAPID_PRIVATE_KEY: "C7doqxZQvp5Iw7G001a7R870dTnYrH_uI3mN3dcIexY",
            VAPID_SUBJECT: "mailto:admin@the1stinning.com",
          },
        },
      };
    }),
  ],
  test: {
    setupFiles: ["./test/apply-migrations.ts"],
  },
});
