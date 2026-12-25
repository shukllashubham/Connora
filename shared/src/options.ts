export const INDUSTRIES = [
  "SaaS and software", "Fintech and banking", "Healthcare", "Retail and D2C", "Manufacturing", "Logistics",
  "Education", "Real estate", "Media and marketing", "Energy and climate", "Agriculture", "Professional services",
  "Government", "Other",
] as const;
export const SIZES = ["1-10", "11-50", "51-200", "201-1000", "1001-5000", "5000+"] as const;
export const REGIONS = [
  "North India", "South India", "West India", "East India", "Rest of Asia", "Middle East and Africa", "Europe",
  "North America", "Latin America", "Australia and New Zealand",
] as const;
export const STAGES = ["Idea", "Pre-seed", "Seed", "Series A", "Series B or later"] as const;
export const GOALS = {
  hire: "Get work done by freelancers and consultants",
  work: "Find projects and earn from my skills",
  introduce: "Earn by introducing people I know",
  sell: "Reach decision makers and win customers",
  raise: "Raise money for my company",
  invest: "Find companies to invest in",
} as const;
export type Goal = keyof typeof GOALS;
