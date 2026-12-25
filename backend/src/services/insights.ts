import type { ProfileInput } from "../inputs.ts";

/** Whole words only, so "CTO" doesn't match "Director". */
export function mentions(text: string, phrase: string) {
  const words = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, " ").trim()} `;
  return words(phrase).trim() !== "" && words(text).includes(words(phrase));
}

/* ---------- What you have in common ---------- */

type You = Pick<ProfileInput, "location" | "company" | "skills" | "interests"> & { name: string; role: string };
type Them = { company: string; industry: string; contactName: string; contactTitle: string; contactLocation: string; contactAbout: string };
type News = { title: string; url: string; source: string; signal: string };
/** Everything shown says where it comes from, so nobody opens with something we guessed. */
export type Point = { text: string; source: string };

const FOUNDS = /\b(founder|co-?founder|owner)\b/i;
const NOTES = "your profile and what you noted about them";

/** Finds only what both sides actually say. Nothing is inferred. */
export function inCommon(you: You, them: Them) {
  const points: Point[] = [];
  const city = you.location.split(",")[0]!.trim();
  const sameCity = city !== "" && mentions(them.contactLocation, city);
  if (sameCity) points.push({ text: `You're both in ${city}`, source: NOTES });
  const shared = [...new Map([...you.interests, ...you.skills].map((s) => [s.toLowerCase(), s])).values()].filter((s) => mentions(them.contactAbout, s)).slice(0, 5);
  for (const s of shared) points.push({ text: `You share ${s}`, source: NOTES });
  const sameCompany = you.company !== "" && mentions(them.contactAbout, you.company);
  if (sameCompany) points.push({ text: `You both know ${you.company}`, source: NOTES });
  const founders = /founder|business owner/i.test(you.role) && FOUNDS.test(them.contactTitle);
  if (founders) points.push({ text: "You both run a company", source: "your role and their job title" });
  return { points, city: sameCity ? city : "", shared, sameCompany, founders };
}

/** LinkedIn's shorter limit, so the note fits on free accounts too. */
export const NOTE_LENGTH = 200;
/** A first message built from what the two have in common, or from their company's news. The person edits it before using it. */
export function openingNote(you: You, them: Them, news: News[]) {
  const { city, shared, founders } = inCommon(you, them);
  const first = them.contactName.trim().split(/\s+/)[0];
  const big = news.find((n) => ["Funding", "Expansion", "Partnership", "Product"].includes(n.signal));
  const why = [
    ...(shared[0] ? [`I noticed we share an interest in ${shared[0]}.`] : []),
    ...(city ? [`I'm in ${city} too.`] : []),
    ...(big ? [`I read the recent ${big.signal.toLowerCase()} news about ${them.company}.`] : []),
    ...(founders ? ["I run a company too."] : []),
    `I'd like to learn more about your work at ${them.company}.`,
  ];
  const build = (reasons: string[]) => [`Hi${first ? ` ${first}` : ""},`, ...reasons, `Would be good to connect. ${you.name.trim().split(/\s+/)[0]}`].join(" ");
  // Two reasons read best. Fall back to fewer when they don't fit.
  return [why.slice(0, 2), why.slice(0, 1), []].map(build).find((n) => n.length <= NOTE_LENGTH) ?? build([]).slice(0, NOTE_LENGTH);
}

/* ---------- Learning from likes ---------- */

export type Icp = Record<"industries" | "sizes" | "regions" | "titles", string[]>;
export type Traits = { industry: string; size: string; region: string; title: string };
export type Liked = Traits & { liked: boolean };

const FIELDS = [
  { trait: "industry", list: "industries", weight: 0.35, name: "industry", say: (v: string) => v },
  { trait: "title", list: "titles", weight: 0.3, name: "job title", say: (v: string) => v },
  { trait: "size", list: "sizes", weight: 0.2, name: "company size", say: (v: string) => `${v} people` },
  { trait: "region", list: "regions", weight: 0.15, name: "region", say: (v: string) => v },
] as const;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const tally = (likes: Liked[], trait: keyof Traits, value: string) => {
  const rows = value.trim() ? likes.filter((l) => same(l[trait], value)) : [];
  const yes = rows.filter((l) => l.liked).length;
  return { yes, no: rows.length - yes };
};

/** How far likes and passes can move a score that starts from the plan. */
const REACH = 40;
export function taste(likes: Liked[], c: Traits) {
  let points = 0;
  const reasons: string[] = [];
  for (const f of FIELDS) {
    const { yes, no } = tally(likes, f.trait, c[f.trait]);
    points += REACH * f.weight * ((yes - no) / (yes + no + 2)); // one choice counts a little, many count a lot
    if (yes >= 2 && yes > no) reasons.push(`${f.say(c[f.trait])} (you liked ${yes})`);
  }
  return { points: Math.round(points), reasons };
}

export type Suggestion = { key: string; add: boolean; field: string; value: string; yes: number; no: number };
/** Changes to the ideal customer that the likes point to. The person decides which ones to take. */
export function suggestIcp(icp: Icp, likes: Liked[]): Suggestion[] {
  return FIELDS.flatMap(({ trait, list, name }) => {
    const wanted = icp[list];
    const has = (v: string) => wanted.some((w) => (trait === "title" ? mentions(v, w) : same(v, w)));
    const total = likes.filter((l) => l.liked && l[trait].trim()).length;
    const seen = [...new Map(likes.filter((l) => l[trait].trim()).map((l) => [l[trait].trim().toLowerCase(), l[trait].trim()])).values()];
    const adds = seen.filter((v) => !has(v)).flatMap((v) => {
      const { yes, no } = tally(likes, trait, v);
      // An empty list means "any", so naming one value narrows the search. That takes stronger evidence.
      return yes >= (wanted.length ? 2 : 3) && yes > 2 * no && (wanted.length > 0 || yes * 2 >= total)
        ? [{ key: `add|${list}|${v}`, add: true, field: name, value: v, yes, no }] : [];
    });
    const drops = wanted.flatMap((v) => {
      const { yes, no } = tally(likes, trait, v);
      return no >= 3 && no > 2 * yes ? [{ key: `drop|${list}|${v}`, add: false, field: name, value: v, yes, no }] : [];
    });
    // Dropping every value would quietly turn the list into "any".
    return [...adds, ...(drops.length < wanted.length ? drops : [])];
  }).sort((a, b) => Math.abs(b.yes - b.no) - Math.abs(a.yes - a.no)).slice(0, 8);
}

export function applySuggestions(icp: Icp, chosen: Suggestion[]): Icp {
  const next = { industries: [...icp.industries], sizes: [...icp.sizes], regions: [...icp.regions], titles: [...icp.titles] };
  for (const s of chosen) {
    const list = s.key.split("|")[1] as keyof Icp;
    next[list] = s.add ? [...next[list], s.value].slice(0, 20) : next[list].filter((v) => v !== s.value);
  }
  return next;
}
