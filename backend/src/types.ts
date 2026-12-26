/** The shape of every answer the API gives, for the frontend. Types only: nothing here runs. */
import type * as charges from "./services/charges.ts";
import type * as funding from "./services/funding.ts";
import type * as home from "./services/home.ts";
import type * as intros from "./services/intros.ts";
import type * as leads from "./services/leads.ts";
import type * as messages from "./services/messages.ts";
import type * as profiles from "./services/profiles.ts";
import type * as projects from "./services/projects.ts";

/** What a value looks like after a trip through JSON: dates become text. */
type Json<T> = T extends Date ? string : T extends (infer U)[] ? Json<U>[] : T extends object ? { [K in keyof T]: Json<T[K]> } : T;
type From<F extends (...args: any[]) => unknown> = Json<Awaited<ReturnType<F>>>;

export type Me = Json<import("./app.ts").Me>;
export type HomeItems = From<typeof home.waitingOn>;
export type Notifications = From<typeof home.listNotifications>;
export type Person = NonNullable<From<typeof profiles.publicProfile>>;
export type AdminOverview = From<typeof profiles.adminOverview>;
export type ProjectList = From<typeof projects.listProjects>;
export type ProjectPage = From<typeof projects.getProject>;
export type ProposalList = From<typeof projects.myProposals>;
export type JobList = From<typeof projects.listJobs>;
export type JobPage = From<typeof projects.getJob>;
export type ConnectionList = From<typeof intros.browseConnections>;
export type MyConnections = From<typeof intros.myConnections>;
export type ConnectionPage = From<typeof intros.getConnection>;
export type WantedList = From<typeof intros.listWanted>;
export type IntroList = From<typeof intros.myIntros>;
export type IntroPage = From<typeof intros.getIntro>;
export type PlanAnswer = { plan: From<typeof leads.getPlan> };
export type LeadList = From<typeof leads.listLeads>;
export type AccountList = From<typeof leads.listAccounts>;
export type AccountPage = From<typeof leads.getAccount>;
export type FundingList = From<typeof funding.listFunding>;
export type FundingPage = From<typeof funding.getFunding>;
export type Money = From<typeof charges.listCharges>;
export type ThreadPage = From<typeof messages.readThread>;
export type ThreadKind = messages.ThreadKind;
