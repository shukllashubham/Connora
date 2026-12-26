import "server-only";

/** The full address of something on the backend, for example "api/me". Vercel fills in API_URL while the site runs. */
export const backend = (path: string) => `${(process.env.API_URL ?? "http://localhost:4000").replace(/\/+$/, "")}/${path}`;
