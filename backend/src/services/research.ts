import { after, NotFound, UserError } from "../core.ts";
import { Account, Research, type Doc } from "../models.ts";

/**
 * Looks a company up in free public sources: Wikidata (facts and leaders), GDELT (news) and Greenhouse (open roles).
 * Answers are shared between everyone who researches the same company, which keeps us inside the sources' limits.
 */
const agent = { "User-Agent": process.env.RESEARCH_USER_AGENT || "company-research/1.0", Accept: "application/json" };
const FRESH = 24 * 3_600_000;
type Found = Pick<Doc<typeof Research>, "facts" | "jobs"> & { news: { title: string; url: string; source: string; day: string; signal: string }[] };

async function json(url: string, ms = 20_000) {
  const res = await fetch(url, { headers: agent, signal: AbortSignal.timeout(ms) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  return JSON.parse(await res.text()); // GDELT reports problems as plain text, which fails here
}

/** "https://www.acme.co.in/about" becomes "acme.co.in". */
export const domainOf = (website: string | null | undefined) => {
  try { return website ? new URL(website).hostname.toLowerCase().replace(/^www\./, "") : null; } catch { return null; }
};
export const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Company names without the legal ending, so "Acme Pvt. Ltd." and "Acme" are the same. */
export const shortName = (s: string) =>
  s.trim().replace(/[\s,]+(pvt\.?|private|ltd\.?|limited|inc\.?|llp|llc|corp\.?|corporation|gmbh|plc)(?=$|[\s,.])/gi, "").replace(/[\s,.]+$/, "") || s.trim();

/** Matched by website, never by name, so a namesake's facts can't be shown. */
async function facts(domain: string | null): Promise<Found["facts"]> {
  if (!domain || !/^[a-z0-9.-]+$/.test(domain)) return null;
  const sites = ["https://www.", "https://", "http://www.", "http://"].flatMap((p) => [`<${p}${domain}>`, `<${p}${domain}/>`]).join(" ");
  const sparql = `SELECT ?item ?itemLabel ?itemDescription ?founded ?staff ?industryLabel ?placeLabel ?countryLabel ?leaderLabel ?parentLabel WHERE {
    { SELECT DISTINCT ?item WHERE { VALUES ?site { ${sites} } ?item wdt:P856 ?site . ?item (wdt:P452|wdt:P169|wdt:P1128|wdt:P159) [] . } LIMIT 1 }
    OPTIONAL { ?item wdt:P571 ?founded } OPTIONAL { ?item wdt:P1128 ?staff } OPTIONAL { ?item wdt:P452 ?industry }
    OPTIONAL { ?item wdt:P159 ?place } OPTIONAL { ?item wdt:P17 ?country } OPTIONAL { ?item wdt:P169 ?leader } OPTIONAL { ?item wdt:P749 ?parent }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul" } } LIMIT 100`;
  const answer = await json(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`);
  const rows: Record<string, { value: string } | undefined>[] = answer?.results?.bindings ?? [];
  if (!rows.length) return null;
  const all = (key: string) => [...new Set(rows.flatMap((r) => (r[key] && !/^Q\d+$/.test(r[key].value) ? [r[key].value] : [])))].slice(0, 5);
  const staff = Number(all("staff")[0]);
  return {
    name: all("itemLabel")[0] ?? domain, about: all("itemDescription")[0] ?? "", founded: all("founded")[0]?.match(/^\d{4}/)?.[0] ?? "",
    staff: Number.isFinite(staff) ? staff : null, industries: all("industryLabel"), based: [all("placeLabel")[0], all("countryLabel")[0]].filter(Boolean).join(", "),
    leaders: all("leaderLabel"), parent: all("parentLabel")[0] ?? "", url: rows[0]!.item!.value.replace(/^http:/, "https:"),
  };
}

const SIGNALS: [string, RegExp][] = [
  ["Funding", /\b(raises?|raised|funding|series [a-f]|seed round|ipo|valuation|investors?)\b/i],
  ["Deal", /\b(acquires?|acquired|acquisition|merger|merges?|buys|stake|takeover)\b/i],
  ["Expansion", /\b(expands?|expansion|opens?|new (office|plant|factory|store|market)s?|enters?|invests?|investment)\b/i],
  ["Hiring", /\b(hir(es?|ing)|jobs|recruit\w*|headcount)\b/i],
  ["Cutbacks", /\b(layoffs?|lays off|job cuts?|shuts?|closes|closure)\b/i],
  ["Leadership", /\b(appoints?|appointed|names|joins|steps down|resigns?|new (ceo|cfo|cto|coo|cmo|chief))\b/i],
  ["Partnership", /\b(partners?|partnership|collaborat\w+|teams up|signs|agreement)\b/i],
  ["Product", /\b(launch(es|ed)?|unveils?|introduces?|rolls out|releases?)\b/i],
  ["Results", /\b(profit|revenue|earnings|results|quarter|q[1-4])\b/i],
];
export const signalIn = (title: string) => SIGNALS.find(([, words]) => words.test(title))?.[0] ?? "";

/** GDELT allows one request every five seconds, so all our servers queue for a turn in the database. */
async function newsTurn() {
  const now = Date.now();
  const row = await Research.collection.findOneAndUpdate({ _id: "turn:gdelt" as never },
    [{ $set: { at: { $add: [{ $max: [{ $ifNull: ["$at", 0] }, now] }, 5_500] } } }], { upsert: true, returnDocument: "after" });
  const wait = row!.at - 5_500 - now;
  if (wait > 20_000) {
    await Research.collection.updateOne({ _id: "turn:gdelt" as never }, { $inc: { at: -5_500 } }); // give the turn back
    throw new Error("Too many people are waiting for news");
  }
  if (wait > 0) await new Promise((ok) => setTimeout(ok, wait));
}

async function news(company: string): Promise<Found["news"]> {
  const name = shortName(company).replace(/["()]/g, " ").trim();
  if (plain(name).length < 3) return [];
  await newsTurn();
  const query = new URLSearchParams({ query: `"${name}" sourcelang:english`, mode: "artlist", format: "json", maxrecords: "60", timespan: "3months", sort: "datedesc" });
  const answer = await json(`https://api.gdeltproject.org/api/v2/doc/doc?${query}`, 30_000);
  const seen = new Set<string>();
  const rows: { url: string; title: string; seendate: string; domain: string }[] = answer?.articles ?? [];
  return rows.flatMap((a) => {
    const [title, date] = [String(a.title ?? "").replace(/\s+/g, " ").trim().slice(0, 200), String(a.seendate ?? "").match(/^(\d{4})(\d\d)(\d\d)/)];
    const key = plain(title);
    // The article may only mention the company in passing, so its name has to be in the headline.
    if (!date || !/^https?:\/\//.test(a.url) || seen.has(key) || !` ${key} `.includes(` ${plain(name)} `)) return [];
    seen.add(key);
    return [{ title, url: a.url, source: String(a.domain ?? ""), day: date.slice(1).join("-"), signal: signalIn(title) }];
  }).sort((a, b) => Number(Boolean(b.signal)) - Number(Boolean(a.signal)) || b.day.localeCompare(a.day)).slice(0, 12);
}

/** Only companies that publish their openings with Greenhouse. The board has to carry the same name. */
async function jobs(company: string, domain: string | null): Promise<Found["jobs"]> {
  const board = domain?.split(".")[0];
  if (!board) return null;
  const base = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}`;
  const owner = await json(base);
  if (!owner || plain(shortName(owner.name ?? "")) !== plain(shortName(company))) return null;
  const list: { title: string; location?: { name?: string } }[] = (await json(`${base}/jobs`))?.jobs ?? [];
  if (!list.length) return null;
  return {
    total: list.length, url: `https://boards.greenhouse.io/${encodeURIComponent(board)}`,
    roles: list.slice(0, 8).map((j) => [j.title, j.location?.name].filter(Boolean).join(", ").slice(0, 160)),
  };
}

const keyFor = (company: string, domain: string | null) => `${plain(shortName(company))}|${domain ?? ""}`;
const view = ({ facts, news, jobs, missing, checkedAt }: Doc<typeof Research>) => ({ facts, news, jobs, missing, checkedAt });

/** What we already know about a company, without asking the sources. */
export async function savedResearch(company: string, website: string | null | undefined) {
  const row = await Research.findById(keyFor(company, domainOf(website))).lean();
  return row ? view(row) : null;
}

export async function researchAccount(me: string, id: string) {
  const account = await Account.findOne({ _id: id, ownerId: me }).lean();
  if (!account) throw new NotFound("account");
  const domain = domainOf(account.website);
  const _id = keyFor(account.company, domain);
  const old = await Research.findById(_id).lean();
  if (old && !old.missing.length && Date.now() - old.checkedAt.getTime() < FRESH) return {};

  const [f, n, j] = await Promise.allSettled([facts(domain), news(account.company), jobs(account.company, domain)]);
  const missing: string[] = [];
  const take = <T>(label: string, r: PromiseSettledResult<T>, before: T | undefined, none: T) => {
    if (r.status === "fulfilled") return r.value;
    console.warn(`Research (${label}): ${r.reason}`);
    missing.push(label);
    return before ?? none; // keep what we had
  };
  const found = { facts: take("company facts", f, old?.facts, null), news: take("news", n, old?.news, []), jobs: take("open roles", j, old?.jobs, null) };
  if (missing.length === 3) throw new UserError("The public sources didn't answer. Try again in a minute.");
  await Research.findOneAndUpdate({ _id }, { ...found, missing, checkedAt: new Date() }, { ...after, upsert: true, runValidators: true });
  return {};
}
