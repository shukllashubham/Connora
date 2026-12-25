const { env } = process;
const https = (host?: string) => (host ? `https://${host}` : undefined);

/**
 * The website addresses people may sign in from, main one first. APP_URL is the real one.
 * On Vercel test deployments, which each get their own address, Vercel tells us what it is.
 */
export const siteUrls = () => (env.VERCEL_ENV === "preview"
  ? [https(env.VERCEL_URL), https(env.VERCEL_BRANCH_URL)]
  : [env.APP_URL]).filter((url) => url !== undefined);

/** Test deployments share the database server with the real site, so they keep their data apart. */
export const databaseName = () => ({ production: "connora", preview: "connora_preview" })[env.VERCEL_ENV ?? ""];
