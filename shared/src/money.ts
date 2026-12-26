const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrExact = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });

export const rupees = (paise: number) => (paise % 100 === 0 ? inr : inrExact).format(paise / 100);

/** What Connora keeps, in basis points (1000 = 10%). Change the business model here. */
export const PLATFORM_BPS = { milestone: 1000, time: 1000, meeting: 2000, deal: 2000 } as const;

export const share = (amount: number, bps: number) => Math.round((amount * bps) / 10_000);
export const percent = (bps: number) => `${bps / 100}%`;
