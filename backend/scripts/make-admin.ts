import mongoose from "mongoose";
import { connect } from "../src/db.ts";
import { Profile } from "../src/models.ts";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) console.error("Usage: npm run make-admin person@example.com");
else {
  await connect();
  const done = await Profile.findOneAndUpdate({ email }, { isAdmin: true });
  console.log(done ? `${email} is now an admin.` : `${email} hasn't signed up and finished a profile yet.`);
  await mongoose.disconnect();
}
