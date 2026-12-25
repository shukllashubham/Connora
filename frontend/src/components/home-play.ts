/**
 * Makes the examples on the home page work: the opening logo, a project checklist, an introduction to drag, a week to plan,
 * a prospect radar, pitches to swipe, and circles that meet on scroll. The page reads fully without it.
 * It works on the page's elements directly, because these run on every frame or drag and React has nothing to keep track of.
 * All companies, projects and startups here are invented examples.
 */
type Child = string | Node;
type On = <K extends keyof DocumentEventMap>(target: EventTarget, type: K, run: (e: DocumentEventMap[K]) => void) => void;

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode) => root.querySelector<T>(sel)!;
const all = <T extends Element = HTMLElement>(sel: string, root: ParentNode) => [...root.querySelectorAll<T>(sel)];
function el(tag: string, text = "", cls = "") {
  const n = document.createElement(tag);
  n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
const button = (text = "") => Object.assign(el("button", text), { type: "button" }) as HTMLButtonElement;
const press = (group: Element[], chosen: Element) => group.forEach((b) => b.setAttribute("aria-pressed", String(b === chosen)));
function facts(rows: [string, string, string?][]) {
  const dl = el("dl");
  for (const [k, v, cls] of rows) dl.append(el("dt", k), el("dd", v, cls));
  return dl;
}

/** Starts everything inside `home` and returns a function that stops it and puts the page back as it was. */
export function play(home: HTMLElement) {
  const stop = new AbortController();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const on: On = (target, type, run) => target.addEventListener(type, run as EventListener, { signal: stop.signal, passive: type === "scroll" });
  const filled: Element[] = []; // emptied again at the end, because this file fills them in
  const undo = [mark, job, link, week, radar, deck, circles].map((start) => start(home, on, calm, filled));
  return () => {
    stop.abort();
    for (const u of undo) u?.();
    for (const f of filled) f.replaceChildren();
  };
}
type Part = (home: HTMLElement, on: On, calm: MediaQueryList, filled: Element[]) => (() => void) | void;

/* ---------- opening: the logo's ring turns to you, and its block reaches out ---------- */
const mark: Part = (home, on, calm) => {
  const hero = $(".hero", home), logo = $<SVGElement>(".mark", home), turn = $<SVGElement>(".mark-turn", home), block = $<SVGElement>(".mark-block", home);
  // It starts turned away with its block out, and settles into the logo.
  let [angle, out] = calm.matches ? [0, 0] : [-1.6, 60], wantAngle = 0, wantOut = 0, frame = 0;
  function step() {
    frame = 0;
    const by = Math.atan2(Math.sin(wantAngle - angle), Math.cos(wantAngle - angle));
    angle += by * 0.09;
    out += (wantOut - out) * 0.09;
    turn.style.transform = `rotate(${angle}rad)`;
    block.style.transform = `translateX(${out}px)`;
    if (Math.abs(by) > 0.001 || Math.abs(wantOut - out) > 0.05) run();
  }
  const run = () => { if (!calm.matches) frame ||= requestAnimationFrame(step); };
  const rest = () => { wantAngle = 0; wantOut = 0; run(); };
  on(hero, "pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const box = logo.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2, far = (Math.hypot(x, y) / box.width) * 200;
    if (far > 20) wantAngle = Math.atan2(y, x);
    wantOut = Math.max(0, Math.min(34, far - 82));
    run();
  });
  on(hero, "pointerleave", rest);
  // Clicking into the email box turns it to the sign-up form. Someone logged in has no form.
  const form = home.querySelector(".trial-form");
  if (form) on(form, "focusin", () => { wantAngle = 2.7; wantOut = 26; run(); });
  on(logo, "click", () => { out = 60; angle -= 2.4; rest(); });
  run();
  return () => cancelAnimationFrame(frame);
};

/* ---------- 1. project ---------- */
const job: Part = (home, on) => {
  const box = $('[data-demo="job"]', home), ticks = all<HTMLInputElement>("input", box);
  function update() {
    const done = ticks.filter((t) => t.checked).length;
    $(".dial-ring", box).style.setProperty("--v", String((done / ticks.length) * 100));
    $("#job-count", box).textContent = `${done}/${ticks.length}`;
    $("#job-say", box).textContent = done === ticks.length ? "Delivered" : done ? "In progress" : "Ready to start";
  }
  for (const t of ticks) on(t, "change", update);
  update();
};

/* ---------- 2. introduction and week ---------- */
const link: Part = (home, on) => {
  const box = $('[data-demo="link"]', home), range = $<HTMLInputElement>("input", box), hint = $(".hint", box);
  function update() {
    const v = Number(range.value);
    box.style.setProperty("--v", String(v));
    box.classList.toggle("is-done", v === 100);
    const stage = v === 100 ? "Commission earned" : v >= 60 ? "Meeting held" : v >= 20 ? "Introduced" : "";
    hint.textContent = stage || "Drag to introduce them";
    range.setAttribute("aria-valuetext", stage || "Not introduced yet");
  }
  on(range, "input", () => {
    box.classList.add("is-used");
    if (Number(range.value) > 93) range.value = "100";
    update();
  });
  update();
};

const week: Part = (home, on, _calm, filled) => {
  const grid = $(".week-grid", home), say = $("#week-say", home);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], start = ["110010", "010100", "001000"];
  let brush: boolean | null = null;
  filled.push(grid);
  grid.replaceChildren(...days.map((d) => el("span", d)), ...["morning", "afternoon", "evening"].flatMap((part, r) => days.map((d, c) => {
    const b = button();
    b.setAttribute("aria-label", `${d} ${part}`);
    b.setAttribute("aria-pressed", String(start[r]![c] === "1"));
    return b;
  })));
  function count() {
    const n = all('[aria-pressed="true"]', grid).length;
    say.textContent = n ? `${n} ${n === 1 ? "session" : "sessions"} this week, on your terms.` : "A week off, on your terms.";
  }
  const isOn = (b: Element) => b.getAttribute("aria-pressed") === "true";
  const set = (b: Element, value: boolean) => { b.setAttribute("aria-pressed", String(value)); count(); };
  const under = (e: Event) => (e.target as Element).closest("button");
  // A mouse can paint across the week. Touch and keyboard toggle one at a time.
  on(grid, "pointerdown", (e) => { const b = under(e); if (b && e.pointerType === "mouse") { brush = !isOn(b); set(b, brush); } });
  on(grid, "pointerover", (e) => { const b = under(e); if (b && brush !== null) set(b, brush); });
  on(document, "pointerup", () => { brush = null; });
  on(grid, "click", (e) => { const b = under(e); if (b && (e.detail === 0 || (e as PointerEvent).pointerType !== "mouse")) set(b, !isOn(b)); });
  count();
};

/* ---------- 3. radar ---------- */
const KINDS = ["SaaS", "Fintech", "Healthcare", "Logistics"], SIZES = ["Under 50 people", "50 to 500", "Over 500"];
/** Name, industry, size, people, yearly growth in %, what they are doing, who decides. */
type Company = [string, number, number, number, number, string, string];
const COMPANIES: Company[] = [
  ['Tidewell Desk', 0, 0, 28, 64, 'moving from pilots to yearly contracts', 'Co-founder'],
  ['Ordinal Loop', 0, 0, 41, 38, 'hiring a first sales team', 'Head of Growth'],
  ['Quillbase Nine', 0, 1, 140, 52, 'launching in Southeast Asia', 'VP Sales'],
  ['Stackmere', 0, 1, 320, 29, 'adding an enterprise plan', 'Chief Revenue Officer'],
  ['Northquay Systems', 0, 2, 900, 18, 'bringing five products under one login', 'Chief Product Officer'],
  ['Helio Ledgerworks', 0, 2, 1400, 14, 'rebuilding its partner programme', 'VP Partnerships'],
  ['Paisa Finch', 1, 0, 34, 71, 'preparing for its first licence audit', 'Founder'],
  ['Coinbrook Lane', 1, 0, 47, 44, 'opening payments to small shops', 'Head of Product'],
  ['Credora Mint', 1, 1, 210, 47, 'cutting loan approval to one day', 'Chief Operating Officer'],
  ['Vaultry Nest', 1, 1, 380, 33, 'expanding to twelve new cities', 'Head of Expansion'],
  ['Meridew Capital Tech', 1, 2, 760, 21, 'replacing its fraud checks', 'Chief Risk Officer'],
  ['Sterlane Pay', 1, 2, 2100, 12, 'moving core systems to the cloud', 'Chief Technology Officer'],
  ['Clinova Thread', 2, 0, 22, 58, 'signing its first ten clinics', 'Founder'],
  ['Pulsegrove', 2, 0, 45, 36, 'adding home visits', 'Head of Operations'],
  ['Medharbour Six', 2, 1, 160, 41, 'opening three diagnostic centres', 'Chief Operating Officer'],
  ['Carewick Labs', 2, 1, 430, 26, 'putting patient records in one place', 'Head of Technology'],
  ['Anvaya Wellgrid', 2, 2, 1100, 17, 'standardising buying across hospitals', 'Head of Procurement'],
  ['Solace Meridian Care', 2, 2, 3200, 9, 'training two hundred new nurses', 'Chief People Officer'],
  ['Parcelfern', 3, 0, 31, 62, 'starting same-day delivery', 'Co-founder'],
  ['Dockyard Kite', 3, 0, 48, 35, 'winning its first export clients', 'Head of Sales'],
  ['Routewren', 3, 1, 190, 49, 'switching a third of its fleet to electric', 'Head of Fleet'],
  ['Cargo Lanterns', 3, 1, 410, 24, 'opening a warehouse near Chennai', 'VP Operations'],
  ['Freightmoor', 3, 2, 850, 19, 'tracking every shipment live', 'Chief Information Officer'],
  ['Longhaul Banyan', 3, 2, 2600, 11, 'merging two regional networks', 'Chief Executive']
];

const radar: Part = (home, on, calm, filled) => {
  const box = $('[data-demo="gtm"]', home), dish = $(".radar", box), card = $(".account", box), beam = $(".beam", box);
  const pick = [0, 1];
  let ranked: Company[] = [];
  const dots = new Map(COMPANIES.map((d) => {
    const b = button();
    on(b, "click", () => show(ranked.indexOf(d)));
    return [d, b];
  }));
  dish.append(...dots.values());
  const fit = (d: Company) => (d[1] === pick[0] ? 58 : 20) + [30, 14, 0][Math.abs(d[2] - pick[1]!)]! + Math.round(d[4] / 8);
  function show(i: number) {
    const d = ranked[i]!, [name, kind, , staff, growth, plan, decides] = d;
    press([...dots.values()], dots.get(d)!);
    const next = button(`Next prospect (${i + 1} of 10)`);
    on(next, "click", () => { show((i + 1) % 10); $("button", card).focus({ preventScroll: true }); });
    const parts: Child[] = [
      el("h3", name), el("p", `${KINDS[kind]}, ${staff.toLocaleString("en-IN")} people. Fit ${fit(d)} of 100.`),
      facts([["Growth", `${growth}% more staff in a year`], ["Priority", plan[0]!.toUpperCase() + plan.slice(1)], ["Decision-maker", decides]]),
      el("q", `I saw you are ${plan}. What has to go right first?`), next,
    ];
    card.replaceChildren(...parts);
  }
  function tune() {
    ranked = [...COMPANIES].sort((a, b) => fit(b) - fit(a));
    ranked.forEach((d, i) => {
      const lit = i < 10, dot = dots.get(d)!;
      const angle = lit ? i * 2.39996 - 0.9 : ((i - 10) / 14) * 6.283, far = lit ? 11.4 * Math.sqrt(i + 0.45) : 44.5;
      dot.style.setProperty("--x", (Math.cos(angle) * far).toFixed(2));
      dot.style.setProperty("--y", (Math.sin(angle) * far).toFixed(2));
      dot.disabled = !lit;
      dot.setAttribute("aria-label", `${d[0]}, fit ${fit(d)}`);
    });
    show(0);
  }
  const sweep = () => { if (!calm.matches) beam.animate([{ rotate: "0deg" }, { rotate: "360deg" }], { duration: 1400, easing: "cubic-bezier(.3,.6,.3,1)" }); };
  const rows = all(".chips", box);
  rows.forEach((row, r) => {
    const group = [KINDS, SIZES][r]!.map((name, i) => {
      const b = button(name);
      on(b, "click", () => { pick[r] = i; press(group, b); tune(); sweep(); });
      return b;
    });
    row.replaceChildren(...group);
    press(group, group[pick[r]!]!);
  });
  filled.push(card, ...rows);
  const seen = new IntersectionObserver((e) => { if (e[0]!.isIntersecting) sweep(); }, { threshold: 0.6 });
  seen.observe(dish);
  tune();
  return () => { seen.disconnect(); for (const d of dots.values()) d.remove(); };
};

/* ---------- 4. pitches ---------- */
const PITCHES = [
  ["Cold-chain sensors for small dairies", "Monthly fee for each chiller", "₹1.5 crore"],
  ["Night-school app for electricians", "Employers pay for each course passed", "₹60 lakh"],
  ["Repair marketplace for medical devices", "Commission on every repair", "₹3 crore"],
] as const;
const deck: Part = (home, on, _calm, filled) => {
  const box = $('[data-demo="deck"]', home), stack = $(".cards", box), say = $("#deck-say", box);
  const pass = $<HTMLButtonElement>('[data-act="pass"]', box), connect = $<HTMLButtonElement>('[data-act="connect"]', box);
  let cards: HTMLElement[] = [], count = 0;
  filled.push(stack);
  function deal() {
    count = 0;
    cards = PITCHES.map(([title, model, need]) => {
      const c = el("article", "", "card");
      c.append(el("h3", title), facts([["Business model", model], ["Funding requirement", need, "need"]]));
      hold(c);
      return c;
    });
    stack.replaceChildren(...[...cards].reverse());
    pass.textContent = "Pass";
    connect.hidden = false;
    settle();
  }
  function settle() {
    cards.forEach((c, i) => {
      c.style.setProperty("--i", String(i));
      c.style.transform = "";
      c.setAttribute("aria-hidden", String(i > 0));
    });
  }
  function decide(yes: boolean) {
    const c = cards.shift();
    if (!c) { say.textContent = ""; deal(); return; }
    const side = yes ? 1 : -1;
    c.style.transform = `translateX(${side * 130}%) rotate(${side * 16}deg)`;
    c.style.opacity = "0";
    c.setAttribute("aria-hidden", "true");
    setTimeout(() => c.remove(), 450);
    if (yes) count++;
    say.textContent = yes ? "You are connected with the founder." : "Passed. Here is the next one.";
    settle();
    if (!cards.length) {
      say.textContent = count ? `You connected with ${count} ${count === 1 ? "founder" : "founders"}.` : "No match this time.";
      pass.textContent = "Start again";
      connect.hidden = true;
      pass.focus({ preventScroll: true });
    }
  }
  function hold(c: HTMLElement) {
    let from: number | null = null, dx = 0;
    on(c, "pointerdown", (e) => {
      if (c !== cards[0]) return;
      from = e.clientX; dx = 0;
      c.setPointerCapture(e.pointerId);
      c.classList.add("is-held");
    });
    on(c, "pointermove", (e) => {
      if (from === null) return;
      dx = e.clientX - from;
      c.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    });
    const drop = () => {
      if (from === null) return;
      from = null;
      c.classList.remove("is-held");
      if (Math.abs(dx) > 90) decide(dx > 0); else c.style.transform = "";
    };
    on(c, "pointerup", drop);
    on(c, "pointercancel", () => { dx = 0; drop(); });
  }
  on(pass, "click", () => decide(false));
  on(connect, "click", () => decide(true));
  deal();
};

/* ---------- 5. circles and the closing ring follow the scroll ---------- */
const circles: Part = (home, on, calm) => {
  const parts = [$(".union", home), $(".closing", home)];
  let queued = 0;
  function update() {
    queued = 0;
    for (const p of parts) {
      const box = p.getBoundingClientRect();
      if (box.top > innerHeight * 1.2 || box.bottom < -innerHeight * 0.2) continue;
      const v = calm.matches ? 1 : (innerHeight * 1.15 - box.top - box.height / 2) / (innerHeight * 0.6);
      p.style.setProperty("--p", Math.max(0, Math.min(1, v)).toFixed(3));
    }
  }
  const queue = () => { queued ||= requestAnimationFrame(update); };
  on(window, "scroll", queue);
  on(window, "resize", queue);
  update();
  return () => cancelAnimationFrame(queued);
};
