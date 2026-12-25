type Params = Record<string, string | string[] | undefined>;

export function readList(params: Params, defaultView: string) {
  const one = (k: string) => (typeof params[k] === "string" ? params[k] : undefined);
  const page = Math.min(Math.max(Math.trunc(Number(one("page"))) || 1, 1), 10_000);
  return { q: one("q")?.trim().slice(0, 100) || undefined, page, view: one("view") ?? defaultView };
}
