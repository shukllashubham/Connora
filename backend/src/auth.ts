import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import mongoose from "mongoose";
import { siteUrls } from "./config.ts";
import { emailEnabled, sendEmail } from "./email.ts";

/**
 * Better Auth doesn't add indexes to MongoDB itself. The first one stops two accounts sharing an email. The ones on
 * expiresAt make MongoDB delete finished sessions and used links, so they don't fill a small database.
 */
export async function indexAuth() {
  const { db } = mongoose.connection;
  await Promise.all([
    db!.collection("user").createIndex({ email: 1 }, { unique: true }),
    db!.collection("session").createIndex({ token: 1 }),
    db!.collection("session").createIndex({ userId: 1 }),
    db!.collection("account").createIndex({ userId: 1 }),
    db!.collection("verification").createIndex({ identifier: 1 }),
    db!.collection("rateLimit").createIndex({ key: 1 }),
    db!.collection("session").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db!.collection("verification").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    // Counts of login attempts hold a number, not a date, so they are cleared here each time a server starts.
    db!.collection("rateLimit").deleteMany({ lastRequest: { $lt: Date.now() - 86_400_000 } }),
  ]);
}

/** Sign-up, sign-in, sessions and password reset, kept in the same MongoDB database. */
export const createAuth = () => betterAuth({
  appName: "Connora",
  baseURL: siteUrls()[0],
  trustedOrigins: siteUrls(),
  database: mongodbAdapter(mongoose.connection.getClient().db(mongoose.connection.name), { client: mongoose.connection.getClient() }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    requireEmailVerification: emailEnabled(),
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }) =>
      sendEmail(user.email, "Reset your Connora password", `Open this link to choose a new password:\n\n${url}\n\nIf you didn't ask for this, you can ignore this email.`),
  },
  emailVerification: {
    sendOnSignUp: emailEnabled(),
    sendOnSignIn: emailEnabled(), // a new link for anyone who lost the first one, or joined before emails worked
    autoSignInAfterVerification: true,
    sendVerificationEmail: ({ user, url }) =>
      sendEmail(user.email, "Confirm your email for Connora", `Welcome to Connora. Open this link to confirm your email:\n\n${url}`),
  },
  // Counted in the database, so limits hold when the backend runs on several servers.
  rateLimit: { enabled: process.env.RATE_LIMIT !== "off", storage: "database" },
  advanced: {
    database: { generateId: () => randomUUID() },
    ipAddress: { ipAddressHeaders: ["x-client-ip"] }, // set by our frontend only, see app.ts
  },
});
export type Auth = ReturnType<typeof createAuth>;
