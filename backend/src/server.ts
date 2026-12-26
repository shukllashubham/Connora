import { app } from "./app.ts";
import { siteUrls } from "./config.ts";

for (const name of ["MONGODB_URI", "BETTER_AUTH_SECRET", "INTERNAL_KEY"]) {
  if (!process.env[name]) throw new Error(`${name} is not set. See backend/.env.example.`);
}
if (!siteUrls().length) throw new Error("APP_URL is not set. See backend/.env.example.");

// Vercel runs the exported app itself. Everywhere else we listen on a port.
if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 4000);
  app.listen(port, () => console.log(`Connora backend is running on port ${port}`));
}

export default app;
