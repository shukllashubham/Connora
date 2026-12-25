import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll } from "vitest";
import { connect } from "../src/db.ts";
import { Profile } from "../src/models.ts";

// Each test file gets its own throwaway database, so files can run side by side.
const base = process.env.TEST_MONGODB_URI ?? "mongodb://localhost:27017/?replicaSet=rs0";
beforeAll(async () => {
  const url = new URL(base);
  url.pathname = `/connora_test_${randomUUID().slice(0, 8)}`;
  await connect(url.toString());
});
afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

export async function person(name: string, extra: object = {}) {
  const id = randomUUID();
  await Profile.create({ _id: id, name, email: `${id}@example.com`, headline: name, trialEndsAt: new Date(), ...extra });
  return id;
}
