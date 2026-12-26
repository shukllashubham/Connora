import { z } from "zod";
import { GOALS, INDUSTRIES, parseIst, REGIONS, ROLES, SIZES, STAGES, type Goal } from "@connora/shared";

const text = (label: string, max: number, min = 1) =>
  z.string({ error: `${label} is missing.` }).trim()
    .min(min, min === 1 ? `${label} is missing.` : `${label} needs at least ${min} characters.`)
    .max(max, `${label} can be at most ${max} characters.`);
const optional = (label: string, max: number) =>
  z.string().trim().max(max, `${label} can be at most ${max} characters.`).default("");

/** Only http and https, so a saved link can never run script when it is clicked. */
const link = (label: string) =>
  z.string().trim().max(500).refine((v) => /^https?:\/\/[^\s.]+\.\S+$/i.test(v), `${label} must be a full link starting with https://`);
const optionalLink = (label: string) =>
  z.string().trim().default("").transform((v) => v || null).pipe(z.union([z.null(), link(label)], { error: `${label} must be a full link starting with https://` }));

const MAX_RUPEES = 10_000_000_000; // 1,000 crore
/** Typed in rupees, stored in paise. */
export const rupeeInput = (label: string, min = 1) =>
  z.string({ error: `${label} is missing.` }).trim().transform((v) => v.replace(/[,\s₹]/g, ""))
    .refine((v) => /^\d+(\.\d{1,2})?$/.test(v), `${label} must be an amount in rupees.`)
    .transform((v) => Math.round(Number(v) * 100))
    .refine((v) => v >= min * 100, `${label} must be at least ₹${min}.`)
    .refine((v) => v <= MAX_RUPEES * 100, `${label} is too large.`);

const lines = (label: string, max: number) =>
  z.string().default("").transform((v) => v.split("\n").map((s) => s.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(200, `Keep each line of ${label} under 200 characters.`)).max(max, `${label} can have at most ${max} lines.`));
const tags = (label: string) =>
  z.string().default("").transform((v) => [...new Set(v.split(",").map((s) => s.trim()).filter(Boolean))])
    .pipe(z.array(z.string().max(60, `Keep each of ${label} under 60 characters.`)).max(20, `${label} can have at most 20 entries.`));
const day = (label: string) => z.string({ error: `${label} is missing.` }).pipe(z.iso.date(`${label} must be a date.`));
const many = <T extends readonly [string, ...string[]]>(options: T) => z.array(z.enum(options)).default([]);

const industry = z.enum(INDUSTRIES, "Choose an industry.");
const size = z.enum(SIZES, "Choose a company size.");
const region = z.enum(REGIONS, "Choose a region.");

export const profileInput = z.object({
  role: z.enum(ROLES, "Choose what you do."),
  headline: text("Your headline", 120),
  bio: optional("Your bio", 2000),
  location: optional("Location", 100),
  company: optional("Company", 100),
  website: optionalLink("Website"),
  linkedin: optionalLink("LinkedIn"),
  skills: tags("your skills"),
  interests: tags("your interests"),
  hourlyRate: z.string().default("").transform((v) => v.trim() || null).pipe(z.union([z.null(), rupeeInput("Hourly rate")], { error: "Hourly rate must be an amount in rupees." })),
  goals: z.array(z.enum(Object.keys(GOALS) as [Goal, ...Goal[]])).min(1, "Choose at least one thing you want to do."),
});
export type ProfileInput = z.output<typeof profileInput>;

export const investorInput = z.object({ investorNote: text("Your background", 1500, 30) });
export type InvestorInput = z.output<typeof investorInput>;

export const projectInput = z.object({
  title: text("Title", 120, 5),
  description: text("Description", 5000, 30),
  skills: tags("the skills"),
  deliverables: lines("the deliverables", 12),
  pricing: z.enum(["fixed", "hourly"], "Choose how you'll pay."),
  budgetMin: rupeeInput("Lowest budget"),
  budgetMax: rupeeInput("Highest budget"),
  deadline: day("Deadline"),
}).refine((v) => v.budgetMax >= v.budgetMin, "The highest budget must be at least the lowest.")
  .refine((v) => v.deliverables.length > 0, "List at least one deliverable.");
export type ProjectInput = z.output<typeof projectInput>;

export const proposalInput = z.object({
  note: text("Your note", 3000, 30),
  amounts: z.array(rupeeInput("Each price")).min(1).max(12),
  days: z.coerce.number("Days must be a number.").int("Days must be a whole number.").min(1, "Days must be at least 1.").max(730, "Days can be at most 730."),
});
export type ProposalInput = z.output<typeof proposalInput>;

export const submitWorkInput = z.object({ note: text("Your note", 2000), url: optionalLink("Link to the work") });
export type SubmitWorkInput = z.output<typeof submitWorkInput>;
export const feedbackInput = z.object({ feedback: optional("Feedback", 2000) });

export const timeInput = z.object({
  day: day("Day"),
  minutes: z.coerce.number("Hours must be a number.").min(0.25, "Log at least a quarter of an hour.").max(24, "A day has 24 hours.").transform((h) => Math.round(h * 60)),
  note: text("What you did", 500),
});
export type TimeInput = z.output<typeof timeInput>;

export const connectionInput = z.object({
  personName: text("Their name", 100),
  personTitle: text("Their job title", 100),
  company: text("Their company", 100),
  industry, size, region,
  relationship: text("How you know them", 600, 20),
  meetingFee: rupeeInput("Meeting commission", 0),
  dealBps: z.coerce.number("Deal commission must be a number.").min(0, "Deal commission can't be negative.").max(30, "Deal commission can be at most 30%.").transform((p) => Math.round(p * 100)),
});
export type ConnectionInput = z.output<typeof connectionInput>;

export const wantedInput = z.object({
  target: text("Who you want to meet", 120, 3), industry,
  reason: text("Why they'd want to meet you", 1500, 30),
  maxFee: rupeeInput("Your budget"),
});
export type WantedInput = z.output<typeof wantedInput>;

export const introRequestInput = z.object({ pitch: text("Your message", 1500, 30) });
export type IntroRequestInput = z.output<typeof introRequestInput>;

export const scheduleInput = z.object({
  meetingAt: z.string({ error: "Pick a time." }).regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/, "Pick a time.").transform(parseIst)
    .refine((d) => !Number.isNaN(d.getTime()), "Pick a time."),
  meetingUrl: link("Meeting link"),
  consent: z.literal("yes", "Confirm that your contact agreed to this meeting."),
}).transform(({ meetingAt, meetingUrl }) => ({ meetingAt, meetingUrl }));
export type ScheduleInput = z.output<typeof scheduleInput>;

export const problemInput = z.object({ problem: text("What went wrong", 1500, 10) });
export const dealInput = z.object({ value: rupeeInput("Deal value"), note: optional("Note", 500) });
export type DealInput = z.output<typeof dealInput>;

export const planInput = z.object({
  offer: text("What you sell", 1000, 10),
  problem: text("The problem you solve", 1000, 10),
  proof: optional("Proof", 1000),
  channels: optional("How you'll reach them", 1000),
  industries: many(INDUSTRIES), sizes: many(SIZES), regions: many(REGIONS),
  titles: tags("the job titles"),
}).refine((v) => v.industries.length + v.sizes.length + v.regions.length + v.titles.length > 0,
  "Choose at least one industry, size, region or job title so we can match leads.");
export type PlanInput = z.output<typeof planInput>;

/** A person's profile page on LinkedIn, with or without the https:// in front. */
const linkedinProfile = z.string().trim().max(300).default("").transform((v, ctx) => {
  if (!v) return null;
  const url = URL.parse(/^https?:\/\//i.test(v) ? v : `https://${v}`);
  if (url && /^([a-z]+\.)?linkedin\.com$/.test(url.hostname) && /^\/in\/[^/]+/.test(url.pathname)) return `https://www.linkedin.com${url.pathname}`;
  ctx.addIssue("Their LinkedIn must be a profile link, like https://www.linkedin.com/in/name");
  return z.NEVER;
});

const blank = z.literal("");
export const accountInput = z.object({
  company: text("Company", 120),
  website: optionalLink("Website"),
  industry: z.union([blank, z.enum(INDUSTRIES)], "Choose an industry from the list.").default(""),
  size: z.union([blank, z.enum(SIZES)], "Choose a size from the list.").default(""),
  region: z.union([blank, z.enum(REGIONS)], "Choose a region from the list.").default(""),
  contactName: optional("Contact name", 100),
  contactTitle: optional("Contact title", 100),
  contactLinkedin: linkedinProfile,
  contactLocation: optional("Their city", 100),
  contactAbout: optional("What you know about them", 2000),
  growth: optional("Growth", 2000),
  mission: optional("Mission", 2000),
  strategy: optional("Strategy", 2000),
});
export type AccountInput = z.output<typeof accountInput>;

export const fundingInput = z.object({
  company: text("Company", 100),
  oneLiner: text("One line about it", 160, 10),
  sector: industry,
  stage: z.enum(STAGES, "Choose a stage."),
  amount: rupeeInput("Amount"),
  product: text("The product", 4000, 30),
  traction: text("Traction", 3000, 10),
  useOfFunds: text("Use of funds", 2000, 10),
  productUrl: optionalLink("Product link"),
  deckUrl: optionalLink("Deck link"),
});
export type FundingInput = z.output<typeof fundingInput>;

export const noteInput = z.object({ note: text("Your note", 1500, 20) });
export const messageInput = z.object({ body: text("Your message", 4000) });

/** Pages and searches in the address bar. Anything odd falls back to the first page. */
export const listQuery = z.object({
  q: z.string().trim().max(100).catch(""),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
  view: z.string().catch(""),
});
export type ListQuery = z.output<typeof listQuery>;

export const yesNo = z.object({ approve: z.boolean() });
export const personInput = z.object({ email: z.string({ error: "Email is missing." }).trim().toLowerCase().min(1, "Email is missing.") });
export const paymentInput = personInput;
export const deleteInput = personInput.extend({ sure: z.literal("yes", "Tick the box to confirm.") });
export const activeInput = z.object({ active: z.boolean() });
export const offerInput = z.object({ connectionId: z.string("Choose one of your connections.").min(1, "Choose one of your connections.") });
export const leadInput = z.object({ status: z.enum(["new", "working", "won", "dismissed"]) });
export const likeInput = z.object({ liked: z.boolean() });
export const linkedinInput = z.object({ status: z.enum(["none", "sent", "connected"]) });
export const suggestionInput = z.object({ keys: z.array(z.string().max(200)).min(1, "Choose at least one change.").max(8) });
export const csvInput = z.object({ csv: z.string("Choose a CSV file.").min(1, "The file is empty.") });
export const threadKind = z.enum(["work", "intro", "interest"]);
export const pricingInput = z.object({
  name: text("Your name", 100), email: z.string({ error: "Email is missing." }).trim().toLowerCase().max(254).pipe(z.email("Check your email address.")),
  note: optional("Your message", 1000), trap: z.string().default(""),
});
