import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

const run = Date.now();

async function join(browser: Browser, name: string, goal: string, options = {}, role = "Founder"): Promise<Page> {
  const page = await (await browser.newContext(options)).newPage();
  await page.goto("/trial");
  await expect(page).toHaveURL(/\/sign-up$/);
  await expect(page.getByRole("link", { name: "Request pricing" })).toBeVisible();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(`${name.toLowerCase()}-${run}@example.com`);
  await page.getByLabel("Password").fill("a long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Which describes you best?").selectOption(role);
  await page.getByLabel(goal).check();
  await page.getByLabel("Headline").fill(`${name}, testing Connora`);
  await page.getByRole("button", { name: "Start using Connora" }).click();
  await expect(page.getByRole("heading", { name: role === "Account executive" ? "GTM intelligence" : `Hello, ${name}` })).toBeVisible();
  const free = ["Earn by introducing people I know", "Find projects and earn"].includes(goal);
  await expect(page.getByText(free ? "Free for freelancers and introducers" : "Free trial: 14 days left")).toBeVisible();
  return page;
}

/** A time in India, as a date and time field expects it. */
const istIn = (ms: number) => new Date(Date.now() + ms + 5.5 * 3_600_000).toISOString().slice(0, 16);

test("an introduction goes from request to paid commission", async ({ browser }) => {
  const introducer = await join(browser, "Ira", "Earn by introducing people I know");
  const founder = await join(browser, "Farid", "Reach decision makers and win customers");
  const company = `Clinic ${run}`;

  await introducer.goto("/app/introductions/connect");
  await introducer.getByLabel("Their name").fill("Kavya Rao");
  await introducer.getByLabel("Job title").fill("CTO");
  await introducer.getByLabel("Company", { exact: true }).fill(company);
  await introducer.getByLabel("Industry").selectOption("Healthcare");
  await introducer.getByLabel("People at the company").selectOption("51-200");
  await introducer.getByLabel("Region").selectOption("South India");
  await introducer.getByLabel("How do you know them?").fill("too short");
  await introducer.getByLabel("Commission per meeting").fill("10,000");
  await introducer.getByLabel("Commission on a closed deal").fill("5");
  await introducer.locator("form").evaluate((f: HTMLFormElement) => { f.noValidate = true; });
  await introducer.getByRole("button", { name: "List connection" }).click();
  await expect(introducer.getByRole("main").getByRole("alert")).toContainText("at least 20 characters");
  await expect(introducer.getByLabel("Their name")).toHaveValue("Kavya Rao"); // nothing typed is lost
  await introducer.getByLabel("How do you know them?").fill("We worked together for six years");
  await introducer.getByRole("button", { name: "List connection" }).click();
  await expect(introducer.getByText("Kavya Rao")).toBeVisible();

  await founder.goto(`/app/introductions?q=${encodeURIComponent(company)}`);
  await expect(founder.getByText(company)).toBeVisible();
  expect(await founder.content()).not.toContain("Kavya");
  await founder.getByRole("link", { name: "Ask to meet" }).click();
  await founder.getByLabel("Who are you").fill("We cut waiting times in clinics by a third.");
  await founder.getByRole("button", { name: "Ask for the introduction" }).click();
  await expect(founder.getByText("Ira has your request")).toBeVisible();
  expect(await founder.content()).not.toContain("Kavya");

  await introducer.goto("/app");
  await introducer.getByRole("link", { name: /Answer a request/ }).click();
  await introducer.getByRole("button", { name: "Yes, I'll ask" }).click();
  // Far enough ahead to pass the check, close enough to wait for.
  const minute = Math.ceil((Date.now() + 2_000) / 60_000) * 60_000;
  await introducer.getByLabel("Date and time").fill(istIn(minute - Date.now() + 500));
  await introducer.getByLabel("Meeting link").fill("https://meet.example.com/abc");
  await introducer.getByLabel(/agreed to this meeting/).check();
  await introducer.getByRole("button", { name: "Set meeting" }).click();
  await expect(introducer.getByText("Join the meeting")).toBeVisible();
  await founder.reload();
  await expect(founder.getByRole("heading", { name: /Kavya Rao/ })).toBeVisible();

  await introducer.waitForTimeout(Math.max(0, minute - Date.now()) + 1_000);
  await introducer.reload();
  await introducer.getByRole("button", { name: "The meeting happened" }).click();
  await expect(introducer.getByText("Waiting for Farid to confirm")).toBeVisible();
  await founder.reload();
  await founder.getByRole("button", { name: "Yes, it happened" }).click();
  await expect(founder.getByText("₹10,000 was added to Money")).toBeVisible();
  await founder.getByLabel("Deal value").fill("2,00,000");
  await founder.getByRole("button", { name: "Report deal" }).click();
  await expect(founder.getByText("commission ₹10,000")).toBeVisible();
  await founder.getByLabel("Write a message").fill("Thank you!");
  await founder.getByRole("button", { name: "Send" }).click();
  await expect(founder.getByText("Thank you!")).toBeVisible();
  await expect(founder.getByLabel("Write a message")).toHaveValue("");

  await founder.goto("/app/money");
  await founder.getByRole("button", { name: "I've paid this" }).first().click();
  await expect(founder.getByText("Marked as paid")).toBeVisible();
  await introducer.goto("/app/money");
  await introducer.getByRole("button", { name: "I received it" }).click();
  await expect(introducer.getByText("Received", { exact: true })).toBeVisible();
});

test("a project goes from post to approved work", async ({ browser }) => {
  const client = await join(browser, "Chetan", "Get work done by freelancers");
  const dev = await join(browser, "Devika", "Find projects and earn");
  const title = `Booking page ${run}`;
  await client.goto("/app/projects/new");
  await client.getByLabel("Title").fill(title);
  await client.getByLabel("Description").fill("A page where patients book a visit with our doctors.");
  await client.getByLabel("Deliverables").fill("Design\nWorking page");
  await client.getByLabel("Lowest budget").fill("20000");
  await client.getByLabel("Highest budget").fill("50000");
  await client.getByLabel("Deadline").fill(istIn(20 * 86_400_000).slice(0, 10));
  await client.getByRole("button", { name: "Post project" }).click();
  await expect(client.getByRole("heading", { name: title })).toBeVisible();

  await dev.goto(`/app/projects?q=${run}`);
  await dev.getByRole("link", { name: title }).click();
  await dev.getByLabel("Why you're right for this").fill("I have built booking pages for two hospitals.");
  await dev.getByLabel("Design, in ₹").fill("10000");
  await dev.getByLabel("Working page, in ₹").fill("25000");
  await dev.getByLabel("Days you need").fill("12");
  await dev.getByRole("button", { name: "Send proposal" }).click();
  await expect(dev.getByRole("heading", { name: "Your proposal", exact: true })).toBeVisible();

  await client.reload();
  await client.getByRole("button", { name: "Hire Devika" }).click();
  await expect(client).toHaveURL(/\/app\/work\//);
  await dev.goto(client.url());
  await dev.getByText("Send for review").first().click();
  await dev.getByLabel("What you did").first().fill("First design");
  await dev.getByRole("button", { name: "Send for review" }).first().click();
  await expect(dev.getByText("In review")).toBeVisible();
  await client.reload();
  await client.getByRole("button", { name: /Approve, ₹10,000/ }).click();
  await expect(client.getByText("Approved")).toBeVisible();

  const outsider = await join(browser, "Omar", "Find projects and earn");
  await outsider.goto(client.url());
  await expect(outsider.getByText("We couldn't find that page")).toBeVisible();
});

test("a salesperson lands on GTM intelligence, and a plan and an imported list turn into leads", async ({ browser }) => {
  const page = await join(browser, "Sana", "Find my next customers", {}, "Account executive");
  await page.getByRole("link", { name: "Write your plan" }).click();
  await page.getByLabel("What do you sell?").fill("Scheduling software");
  await page.getByLabel("What problem does it solve?").fill("Long waiting times");
  await page.getByLabel("Logistics").check();
  await page.getByRole("button", { name: "Save plan" }).click();
  await page.goto("/app/leads?view=accounts");
  await page.getByLabel("CSV file").setInputFiles({
    name: "a.csv", mimeType: "text/csv", buffer: Buffer.from("company,industry\nFast Freight,Logistics\nCorner Shop,Education\n"),
  });
  await page.getByRole("button", { name: "Import" }).click();
  await expect(page.getByRole("link", { name: "Fast Freight" })).toBeVisible();
  await page.getByRole("link", { name: "Fast Freight" }).click();
  await expect(page.getByRole("button", { name: "Research this company" })).toBeVisible();
  await page.getByLabel("Decision maker").fill("Ravi Shah");
  await page.getByLabel("Their LinkedIn profile").fill("linkedin.com/in/ravi");
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByLabel("Your note")).toHaveValue(/^Hi Ravi,/);
  await expect(page.getByRole("link", { name: "Copy note and open profile" })).toHaveAttribute("href", "https://www.linkedin.com/in/ravi");
  await page.getByRole("button", { name: "I sent the request" }).click();
  await expect(page.getByText("Request sent")).toBeVisible();
  await page.getByRole("button", { name: "Like", exact: true }).click();
  await expect(page.getByText("Liked", { exact: true })).toBeVisible();
  await page.goto("/app/leads");
  await expect(page.getByText("Fast Freight")).toBeVisible();
  await expect(page.getByText("Corner Shop")).toHaveCount(0);
  await page.getByRole("button", { name: "Work on it" }).first().click();
  await page.goto("/app/leads?view=working");
  await expect(page.getByRole("button", { name: "Won" })).toBeVisible();
});

test("private pages need an account, and logging in works from the home screen", async ({ browser, page }) => {
  await page.goto("/app/money");
  await expect(page).toHaveURL(/\/sign-in/);
  const me = await join(browser, "Lena", "Raise money for my company");
  await me.getByRole("button", { name: "Log out" }).click();
  await expect(me.getByRole("heading", { level: 1 })).toHaveText("Connora, where work gets done, and opportunities turn into revenue.");
  await me.getByRole("link", { name: "Login" }).click();
  await expect(me).toHaveURL(/\/sign-in$/); // the home page has an email box too
  await me.getByLabel("Email").fill(`lena-${run}@example.com`);
  await me.getByLabel("Password").fill("wrong password");
  await me.getByRole("button", { name: "Log in" }).click();
  await expect(me.getByRole("main").getByRole("alert")).toBeVisible();
  await me.getByLabel("Password").fill("a long password");
  await me.getByRole("button", { name: "Log in" }).click();
  await expect(me.getByRole("heading", { name: "Hello, Lena" })).toBeVisible();
});

test("a password can be reset only with a valid link", async ({ page }) => {
  await page.goto("/reset?token=made-up");
  await page.getByLabel("Password").fill("another long password");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
});

test("only public pages are counted as visits, without anything secret", async ({ page }) => {
  // Stands in for Vercel's script: takes the filter the site registers, so the test can ask what would be sent.
  await page.route("**/_vercel/insights/script.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  await page.goto("/reset?token=made-up");
  const sent = (path: string) => page.evaluate((p) => {
    const queue = (window as unknown as { vaq: [string, (e: object) => { url: string } | null][] }).vaq;
    const filter = queue.find(([name]) => name === "beforeSend")![1];
    return filter({ type: "pageview", url: location.origin + p })?.url.replace(location.origin, "") ?? null;
  }, path);
  await expect.poll(() => page.evaluate(() => "vaq" in window)).toBe(true);
  expect(await sent("/reset?token=made-up#x")).toBe("/reset");
  expect(await sent("/")).toBe("/");
  expect(await sent("/app")).toBeNull();
  expect(await sent("/app/people/123")).toBeNull();
});

test("the header follows the page, and the trial starts from the home page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const header = page.locator("header").first();
  await expect(header.getByRole("navigation").getByRole("link")).toHaveCount(5);
  for (const [name, theme] of [["Marketplace", "white"], ["Network", "white"], ["GTM intelligence", "white"], ["Fundraising", "white"], ["Vision", "white"]] as const) {
    await header.getByRole("link", { name }).click();
    await expect(header.getByRole("link", { name })).toHaveAttribute("aria-current", "true");
    await expect(header).toHaveAttribute("data-theme", theme);
  }
  await expect(page.locator("#network").getByRole("heading", { name: "Where Talent Builds Its Own Opportunities" })).toHaveCount(1);
  await header.getByRole("link", { name: "Login" }).click();
  await page.getByRole("link", { name: "Start your free trial" }).click();
  await expect(page).toHaveURL(/\/sign-up$/);
  await page.goto("/");
  await page.setViewportSize({ width: 375, height: 750 });
  await page.getByRole("button", { name: "Menu" }).click();
  await header.getByRole("link", { name: "Fundraising" }).click();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible(); // it closed again
  await expect(header.getByRole("link", { name: "Free trial" })).toHaveAttribute("href", "/sign-up");
  // An email typed on the home page is waiting in the form, and never shows in the address.
  await page.getByRole("main").getByLabel("Email").fill(`homa-${run}@example.com`);
  await page.getByLabel("What brings you to Connora?").selectOption("I'm looking for project work");
  await page.getByRole("main").getByRole("button", { name: "Join free" }).click();
  await expect(page).toHaveURL(/\/sign-up$/);
  await expect(page.getByRole("heading", { name: "Join Connora free" })).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(`homa-${run}@example.com`);
  await page.getByLabel("Your name").fill("Homa");
  await page.getByLabel("Password").fill("a long password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Homa" })).toBeVisible();
  await expect(page.getByLabel("Find projects and earn from my skills")).toBeChecked();
  await expect(page.locator('input[name="goals"]:checked')).toHaveCount(1);
});

test("the examples on the home page work, also after coming back to it", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/");
  for (const visit of [1, 2]) {
    const [job, link, gtm, deck] = ["job", "link", "gtm", "deck"].map((d) => page.locator(`[data-demo="${d}"]`)) as [Locator, Locator, Locator, Locator];
    for (const t of ["Working build", "Testing and fixes", "Launch and handover"]) await job.getByLabel(t).check();
    await expect(job.getByText("Delivered")).toBeVisible();
    await link.getByRole("slider").fill("100");
    await expect(link.getByText("Commission earned")).toBeVisible();
    await expect(page.locator(".week-grid button")).toHaveCount(18);
    await page.getByRole("button", { name: "Mon evening" }).click();
    await expect(page.getByText("7 sessions this week")).toBeVisible();
    await gtm.getByRole("button", { name: "Fintech" }).click();
    await expect(gtm.locator(".radar button:enabled")).toHaveCount(10);
    await expect(gtm.getByText("These companies are invented")).toBeVisible();
    await gtm.getByRole("button", { name: "Next prospect (1 of 10)" }).click();
    await expect(gtm.getByRole("button", { name: "Next prospect (2 of 10)" })).toBeFocused();
    for (const act of ["Connect", "Pass", "Connect"]) await deck.getByRole("button", { name: act }).click();
    await expect(deck.getByText("You connected with 2 founders.")).toBeVisible();
    if (visit === 1) {
      await page.locator("header").getByRole("link", { name: "Login" }).click();
      await page.getByRole("link", { name: "Connora" }).first().click();
      await expect(job).toBeVisible();
    }
  }
  expect(problems).toEqual([]);
});

test("Google and LinkedIn are one click away on every login and sign-up form", async ({ page }) => {
  const opened: URL[] = [];
  await page.route(/accounts\.google\.com|www\.linkedin\.com/, (route) => { opened.push(new URL(route.request().url())); return route.fulfill({ body: "provider" }); });
  for (const [path, name, id] of [["/sign-in", "LinkedIn", "linkedin"], ["/sign-up", "Google", "google"]] as const) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: /Continue with/ })).toHaveCount(2);
    await page.getByRole("button", { name: `Continue with ${name}` }).click();
    await expect(page.getByText("provider")).toBeVisible();
    expect(opened.at(-1)!.searchParams.get("redirect_uri")).toBe(`http://localhost:3100/api/auth/callback/${id}`);
    expect(opened.at(-1)!.searchParams.get("client_id")).toBe(`test-${id}`);
  }
  await page.goto("/sign-in?error=access_denied");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("You cancelled");
});

test("no price is shown, and anyone can request it", async ({ page }) => {
  for (const path of ["/", "/sign-up", "/pricing"]) {
    await page.goto(path);
    await expect(page.getByText(/2,000|per user|a month/)).toHaveCount(0);
  }
  await page.goto("/");
  await page.getByRole("link", { name: "Request pricing" }).click();
  await page.waitForURL("/pricing");
  await page.getByLabel("Your name").fill("Visitor");
  await page.getByLabel("Email").fill(`visitor-${run}@example.com`);
  await page.getByRole("button", { name: "Request pricing" }).click();
  await expect(page.getByText("We've got your request")).toBeVisible();
});

test("nothing scrolls sideways on a phone", async ({ browser }) => {
  const page = await join(browser, "Maya", "Get work done", { viewport: { width: 375, height: 750 } });
  for (const path of ["/", "/sign-up", "/pricing", "/app", "/app/introductions", "/app/introductions/connect", "/app/projects", "/app/projects/new",
    "/app/leads", "/app/leads/plan", "/app/leads?view=accounts", "/app/funding", "/app/money", "/app/settings"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
