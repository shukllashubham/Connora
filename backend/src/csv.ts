import { UserError } from "./core.ts";
import { accountInput, type AccountInput } from "./inputs.ts";

/** Reads CSV with quoted cells, doubled quotes and either line ending. */
export function parseCsv(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const s = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((r) => r.some((v) => v.trim()));
}

export const CSV_COLUMNS = {
  company: "company", website: "website", industry: "industry", size: "size", region: "region",
  "contact name": "contactName", "contact title": "contactTitle", "contact linkedin": "contactLinkedin", "contact city": "contactLocation",
} as const;
const MAX_ROWS = 1000;

export function readAccounts(source: string): AccountInput[] {
  const [head, ...rows] = parseCsv(source);
  const keys = (head ?? []).map((h) => CSV_COLUMNS[h.trim().toLowerCase() as keyof typeof CSV_COLUMNS]);
  if (!keys.includes("company")) throw new UserError('The first row must name the columns, including one called "company".');
  if (!rows.length) throw new UserError("The file has no companies in it.");
  if (rows.length > MAX_ROWS) throw new UserError(`Import at most ${MAX_ROWS} companies at a time.`);
  return rows.map((r, i) => {
    const result = accountInput.safeParse(Object.fromEntries(keys.flatMap((k, j) => (k ? [[k, r[j]?.trim() ?? ""]] : []))));
    if (!result.success) throw new UserError(`Row ${i + 2}: ${result.error.issues[0]!.message}`);
    return result.data;
  });
}
