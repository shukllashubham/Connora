import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

const url = (path: string) => `${process.env.API_URL ?? "http://localhost:4000"}/api${path}`;

async function call(path: string, init?: RequestInit) {
  return fetch(url(path), { ...init, cache: "no-store", headers: { "Content-Type": "application/json", cookie: (await headers()).get("cookie") ?? "" } });
}

/** Reads from the backend as the signed-in person. */
export async function get<T>(path: string): Promise<T> {
  const res = await call(path);
  if (res.status === 401) redirect("/sign-in");
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`GET ${path} answered ${res.status}`);
  return res.json();
}

/** Like get, but null when nobody is signed in. */
export async function getOrNull<T>(path: string): Promise<T | null> {
  if (!(await headers()).get("cookie")) return null;
  const res = await call(path).catch(() => null); // the public home page still works if the backend is down
  return res?.ok ? res.json() : null;
}

/** Sends a change. Problems the person can fix come back as `error`. */
export async function send<T = object>(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<{ data?: T; error?: string }> {
  const res = await call(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status === 401) redirect("/sign-in");
  const answer = await res.json().catch(() => ({}));
  return res.ok ? { data: answer } : { error: answer.error ?? "Something went wrong on our side. Try again in a moment." };
}

/** Builds a query string, leaving out anything empty. */
export const query = (params: Record<string, string | number | undefined>) =>
  `?${new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]))}`;
