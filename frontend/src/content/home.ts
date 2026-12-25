/** Every word on the home page. Change the marketing copy here without touching the layout. */
export const home = {
  headline: "Connora is where business gets connected, work gets done, and opportunities turn into revenue.",
  eyebrow: "14-day free trial",
  lede: "Connora is an integrated business ecosystem built for founders, business owners, account executives, sales professionals, operators, investors, freelancers, and professionals who sell to and build for businesses.",
  trial: "Start your 14-day free trial",
  getFree: "Get free access",
  trialTitle: "Try Connora free for 14 days",
  free: "for freelancers, independent consultants, industry experts and channel partners.",
  how: "See how it works",
  platform: "At its core, Connora brings together three powerful ecosystems: project execution, monetised professional networking, and go-to-market intelligence.",
  points: [
    {
      id: "marketplace", theme: "white", nav: "Marketplace", name: "Project Marketplace", promise: "Where Work Gets Done", cta: "trial",
      text: ["Companies and founders can post projects with defined deliverables, budgets, and timelines. Freelancers, software developers, independent consultants, and specialised professionals can discover opportunities, collaborate, and deliver work on an hourly or project-based model."],
    },
    {
      id: "network", theme: "sky", cta: "free", nav: "Network", tile: "Professional Network and Independent Work", name: "Monetised Professional Network", promise: "Where Introductions Create Value",
      text: ["Connora turns professional relationships into business opportunities. Independent consultants, industry experts, and channel partners can monetise their networks by introducing founders and businesses to relevant decision-makers, facilitating qualified meetings, and earning commissions for successful introductions and opportunities."],
      // Shares the Network section: both are about people earning from what they know and who they know.
      also: { name: "Independent Work", promise: "Where Talent Builds Its Own Opportunities", text: "Connora enables the next generation of independent professionals to work on their own terms. Freelancers, developers, consultants, and operators can monetise their expertise, take on flexible projects, build professional relationships, and create additional income streams." },
    },
    {
      id: "gtm", theme: "blue", cta: "trial", nav: "GTM intelligence", name: "GTM Intelligence", promise: "Where Businesses Find Their Next Customer",
      text: [
        "Connora empowers SaaS founders, business owners, account executives, and sales professionals with actionable go-to-market intelligence. Users can identify and prioritise target accounts, understand company growth, business priorities, strategic initiatives, and decision-makers, and build more relevant sales conversations.",
        "The platform helps users discover ten new prospects daily, aligned with their Ideal Customer Profile (ICP), along with relevant decision-makers and account intelligence.",
      ],
    },
    {
      id: "fundraising", theme: "coral", cta: "trial", nav: "Fundraising", name: "Fundraising Ecosystem", promise: "Where Capital Meets Opportunity",
      text: ["Founders can showcase their products, business models, and funding requirements through the platform, enabling investors to discover promising opportunities, evaluate businesses, and connect with founders for potential investments."],
    },
    {
      id: "vision", theme: "ink", nav: "Vision", name: "Our Vision",
      promise: "To build a connected business ecosystem where opportunities, talent, capital, and relationships come together to create measurable value.",
      text: ["Built in India. Designed for a connected world."], cta: "none",
    },
  ],
  howTitle: "Set up once. Start moving.",
  steps: [
    ["Create your profile", "Say what you are building, selling, investing in or offering."],
    ["Choose your next move", "Post a project, request an introduction, work your prospects or open a funding request."],
    ["Track it to done", "Follow every project, introduction and request from your dashboard."],
  ],
  closing: "Turn your next opportunity into revenue.",
  closingText: "Try the whole platform free for 14 days.",
  footer: "Where business gets connected, work gets done, and opportunities turn into revenue. Built in India. Designed for a connected world.",
} as const;
