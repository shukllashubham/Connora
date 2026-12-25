import type { NextRequest } from "next/server";
import { backend } from "@/lib/backend";

/** Passes sign-in requests to the backend, so its cookies belong to this site and nothing needs cross-site access. */
async function forward(req: NextRequest) {
  const headers = new Headers({ "x-internal-key": process.env.INTERNAL_KEY ?? "" });
  for (const name of ["accept", "content-type", "cookie", "origin", "referer", "user-agent"]) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }
  // The host sets this header itself. Sign-in limits are counted per address.
  headers.set("x-client-ip", req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1");
  const { pathname, search } = req.nextUrl;
  const res = await fetch(backend(`${pathname.slice(1)}${search}`), {
    method: req.method, headers, body: req.method === "POST" ? await req.arrayBuffer() : undefined, redirect: "manual", cache: "no-store",
  });
  const answer = new Headers();
  for (const name of ["content-type", "location", "retry-after", "x-retry-after"]) {
    const value = res.headers.get(name);
    if (value) answer.set(name, value);
  }
  for (const cookie of res.headers.getSetCookie()) answer.append("set-cookie", cookie);
  return new Response(res.body, { status: res.status, headers: answer });
}
export { forward as GET, forward as POST };
