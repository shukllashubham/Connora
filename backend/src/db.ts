import mongoose, { type ClientSession } from "mongoose";
import { databaseName } from "./config.ts";

// Every query made inside a transaction joins it without passing a session around.
mongoose.set("transactionAsyncLocalStorage", true);
mongoose.set("strictQuery", "throw");

let ready: Promise<unknown> | undefined;

/** Connects once and makes sure every index exists. The indexes are what prevent duplicate charges, jobs and leads.
 * Five connections per server keeps inside the limit of a free MongoDB Atlas cluster when many servers run at once. */
export function connect(uri = process.env.MONGODB_URI) {
  if (ready) return ready;
  if (!uri) throw new Error("MONGODB_URI is not set");
  return (ready = mongoose.connect(uri, { serverSelectionTimeoutMS: 8_000, maxPoolSize: 5, dbName: databaseName() })
    .then(() => Promise.all(Object.values(mongoose.models).map((m) => m.init())))
    .catch((e) => { ready = undefined; throw e; })); // let the next request try again
}

/** Runs several changes as one. Only queries that skip Mongoose need the session handed to them. MongoDB retries the whole function when two people touch the same record at once. */
export const together = <T>(work: (session: ClientSession) => Promise<T>): Promise<T> => mongoose.connection.transaction(work) as Promise<T>;
