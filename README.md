# Connora

Connora is where business gets connected, work gets done, and opportunities turn into revenue.

| Area | What people can do |
| --- | --- |
| Introductions | List people they can introduce, ask to meet them, set the meeting, confirm it, and track the commission |
| Projects | Post deliverables with a budget and deadline, hire from proposals, review work or hours |
| Leads | Write a go-to-market plan, get up to ten matching leads a day, keep notes on target accounts |
| Funding | Show a product to investors an admin has approved, then talk to the ones they choose |
| Money | See what is owed, to whom, and what Connora keeps |

## How it's built

- `backend/`: the API. Express and Node, with MongoDB through Mongoose. All rules and permissions live in `src/services`.
- `frontend/`: the website. Next.js and Tailwind. It holds no rules of its own: it reads from the API and sends changes to it.
- `shared/`: money, dates, the trial length and the lists of options that both sides use.

Browsers only ever talk to the frontend, which passes sign-in requests and cookies on to the backend.

## Run it

You need Node 22.18 or later and Docker.

```sh
npm install
npm run db                                    # starts MongoDB
cp backend/.env.example backend/.env          # then fill in the two secrets
cp frontend/.env.example frontend/.env.local  # use the same INTERNAL_KEY
npm run dev:backend                           # in one terminal
npm run dev:frontend                          # in another
```

Open http://localhost:3000. The free trial link is http://localhost:3000/trial.

To approve investors and settle disputes, sign up, finish your profile, then run `npm run make-admin you@example.com`.

## Test it

```sh
npm run typecheck
npm test                          # rules and permissions, against a real MongoDB
npm run build && npm run e2e      # whole journeys in a browser (first time: npx playwright install chromium)
```

## Put it online

`vercel.json` runs both parts in one Vercel project. The frontend is public, and the backend is private: Vercel gives the frontend its address as `API_URL`.
Set these variables on the project:

| Variable | Production | Preview (test deployments) |
| --- | --- | --- |
| `MONGODB_URI` | yes, from the MongoDB Atlas integration | yes |
| `BETTER_AUTH_SECRET`, `INTERNAL_KEY` | yes, two long random strings | yes, different ones |
| `APP_URL` | the public address | the fixed test address |
| `RESEND_API_KEY` | to send emails, from the Resend integration | yes |
| `EMAIL_FROM` | only once Resend has verified the domain | same |
| `HIDDEN_SIGN_IN` | optional, `google,linkedin` keeps those buttons off | same |
| `ADMIN_EMAIL` | optional, whoever confirms this email becomes an admin | same |
| `BLOB_READ_WRITE_TOKEN` | only to copy requests from the first website | same |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional, shows the Google button | same |
| `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | optional, shows the LinkedIn button | same |

Register `<APP_URL>/api/auth/callback/google` and `<APP_URL>/api/auth/callback/linkedin` with the two providers.

Real data goes in the database `connora`, and test deployments use `connora_preview` on the same free server.

On another host, run the two parts separately with the variables from each `.env.example`. MongoDB must be a replica set, and the
host must set `x-forwarded-for` itself, because login attempts are limited per address.

## Decisions to know about

- **Money** is stored in paise. What Connora keeps is set in `shared/src/money.ts`: 10% of project work and 20% of introduction commission. These are starting guesses.
- **No payments yet.** People pay each other directly and record it. `backend/src/services/charges.ts` is where a payment provider would plug in.
- **Trial.** Every account gets 14 days, shown in the menu. No price is shown anywhere: people ask on `/pricing`, and each request is
  saved, listed on the Admin page and emailed to `REQUESTS_EMAIL` (`backend/src/services/pricing.ts`). If nobody pays after the trial, new paid activity stops (`starts` in `backend/src/app.ts`), while agreed work,
  messages and money carry on. Payments aren't taken online yet: an admin records each paid month on the Admin page.
- **Free:** sending proposals, listing connections and making introductions. That is what freelancers, consultants, experts and channel partners do.
- **A contact's name is private** until the introducer records that they agreed to the meeting.
- **No commission on investor introductions,** and funding requests are visible only to approved investors. Get legal advice on Indian securities rules before opening this to the public.
- **LinkedIn requests are sent by the person, on LinkedIn.** Its invitations API is only for approved partners, so Connora writes a note, copies it and opens the profile.
  What Connora knows about a prospect is typed in by the user or comes from public company research.
- **Likes** move lead scores by up to 40 points and suggest changes to the ideal customer (`backend/src/services/insights.ts`). Nothing in the plan changes until the person agrees.
- **Leads come from Connora's own network** and the accounts people add.
- **Company research** on an account comes from free public sources: Wikidata, GDELT and Greenhouse (`backend/src/services/research.ts`). It is kept for 30 days and shared
  between people who research the same company. None of them gives decision makers' email addresses.
- **No admin by default.** Without `ADMIN_EMAIL` nobody can record payments, approve investors, settle disputes, or export and delete a person's data.
- **Visits** to public pages are counted with Vercel Web Analytics (`frontend/src/components/visits.tsx`), without cookies. Pages under `/app` and anything after `?` in an address are left out.
  See the numbers in the Analytics tab of the Vercel project. The free plan counts 50,000 page views a month and shows the last month.
- **Home page wording** is all in `frontend/src/content/home.ts`.
