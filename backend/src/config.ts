const { env } = process;
const https = (host?: string) => (host ? `https://${host}` : undefined);

/**
 * The website addresses people may sign in from, main one first. APP_URL is the real one.
 * Vercel test deployments also get an address of their own each time, and Vercel tells us what it is.
 */
export const siteUrls = () => (env.VERCEL_ENV === "preview"
  ? [env.APP_URL, https(env.VERCEL_URL), https(env.VERCEL_BRANCH_URL)]
  : [env.APP_URL]).filter((url) => url !== undefined);

/** Test deployments share the database server with the real site, so they keep their data apart. */
export const databaseName = () => ({ production: "connora", preview: "connora_preview" })[env.VERCEL_ENV ?? ""];

/** Keeps a sign-in button off a site whose keys are already set, for example until Google has approved the app. */
export const hiddenSignIn = (provider: string) => (env.HIDDEN_SIGN_IN ?? "").split(",").includes(provider);
/** The person who runs Connora. They become an admin once they log in with this confirmed email. */
export const isAdminEmail = (user: { email: string; emailVerified: boolean }) => user.emailVerified && user.email.toLowerCase() === env.ADMIN_EMAIL?.trim().toLowerCase();
