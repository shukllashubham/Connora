import { defineConfig } from "@playwright/test";

const site = "http://localhost:3100";
const api = "http://localhost:4100";
const shared = { APP_URL: site, INTERNAL_KEY: "only-for-tests",
  GOOGLE_CLIENT_ID: "test-google", GOOGLE_CLIENT_SECRET: "test", LINKEDIN_CLIENT_ID: "test-linkedin", LINKEDIN_CLIENT_SECRET: "test",
};

export default defineConfig({
  testDir: "e2e", timeout: 100_000, retries: 0, fullyParallel: true, workers: 3,
  use: { baseURL: site, trace: "retain-on-failure" },
  // Run `npm run build` first, with MongoDB running (`npm run db`).
  webServer: [
    {
      command: "npm start -w backend", url: `${api}/health`,
      env: {
        ...shared, PORT: "4100", BETTER_AUTH_SECRET: "only-for-tests-0123456789abcdefghij", RESEND_API_KEY: "", RATE_LIMIT: "off",
        MONGODB_URI: process.env.TEST_MONGODB_URI ?? "mongodb://localhost:27017/connora_e2e?replicaSet=rs0",
      },
    },
    { command: "npm start -w frontend -- -p 3100", url: `${site}/sign-in`, env: { ...shared, API_URL: api } },
  ],
});
