/**
 * Makes the examples on the home page work: the opening rings, a project checklist, an introduction to drag, a week to plan,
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
const button = (text = "", cls = "") => Object.assign(el("button", text, cls), { type: "button" }) as HTMLButtonElement;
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
  const undo = [rings, job, link, week, radar, deck, circles].map((start) => start(home, on, calm, filled));
  return () => {
    stop.abort();
    for (const u of undo) u?.();
    for (const f of filled) f.replaceChildren();
  };
}
type Part = (home: HTMLElement, on: On, calm: MediaQueryList, filled: Element[]) => (() => void) | void;

/* ---------- opening: rings turn towards the pointer and link up ---------- */
type Ring = { x: number; y: number; r: number; a: number; vx: number; vy: number; born: number; to: Ring | null; gap: number };
const rings: Part = (home, on, calm) => {
  const canvas = $<HTMLCanvasElement>(".scene", home), hero = canvas.parentElement!, lead = $(".hero-lead", home);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let w = 0, h = 0, frame = 0, last = 0, flash = 0, visible = true;
  let quiet = { l: 0, r: 0, t: 0, b: 0 };
  let pointer: { x: number; y: number } | null = null;
  const list: Ring[] = [];

  const ring = (x: number, y: number, r: number): Ring => {
    const a = Math.random() * 6.283;
    return { x, y, r, a, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, born: 0, to: null, gap: 0 };
  };
  function size() {
    const box = hero.getBoundingClientRect(), t = lead.getBoundingClientRect(), scale = Math.min(devicePixelRatio || 1, 2);
    const [ow, oh] = [w, h];
    [w, h] = [box.width, box.height];
    // Rings fade behind the words so the text stays easy to read.
    quiet = { l: t.left - box.left, r: t.right - box.left, t: t.top - box.top, b: t.bottom - box.top };
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx!.setTransform(scale, 0, 0, scale, 0, 0);
    if (!list.length) {
      const n = w < 700 ? 13 : 26;
      for (let i = 0; i < n; i++) // spread evenly
        list.push({ ...ring(((i * 0.618) % 1) * w, ((i + 0.5) / n) * h, i % 6 === 0 ? 40 : 12 + ((i * 7) % 15)), born: 1 });
    } else for (const g of list) { g.x *= w / ow; g.y *= h / oh; }
    if (calm.matches) draw(0);
  }
  function draw(dt: number) {
    const c = ctx!;
    c.clearRect(0, 0, w, h);
    flash = Math.max(0, flash - dt * 0.5);
    const reach = (w < 700 ? 130 : 190) + flash * 260;
    for (const g of list) {
      g.born = Math.min(1, g.born + dt * 3);
      g.x += g.vx * dt; g.y += g.vy * dt;
      if (g.x < -50) g.x = w + 50; else if (g.x > w + 50) g.x = -50;
      if (g.y < -50) g.y = h + 50; else if (g.y > h + 50) g.y = -50;
      g.to = null; g.gap = reach;
    }
    list.forEach((a, i) => {
      for (const b of list.slice(i + 1)) {
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < a.gap) { a.gap = d; a.to = b; }
        if (d < b.gap) { b.gap = d; b.to = a; }
      }
    });
    for (const g of list) {
      const under = g.x > quiet.l - g.r && g.x < quiet.r + g.r && g.y > quiet.t - g.r && g.y < quiet.b + g.r;
      const full = under ? 0.3 : 1;
      const near = pointer && !under ? Math.hypot(pointer.x - g.x, pointer.y - g.y) : Infinity;
      const close = near < 230, lit = close ? 1 - near / 230 : 0, target = close ? pointer : g.to;
      if (target) {
        const turn = Math.atan2(target.y - g.y, target.x - g.x) - g.a;
        g.a += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 4);
      }
      const r = g.r * g.born, wide = r * 0.46;
      if (close || g.to?.to === g) { // the block leaves the ring and becomes the link
        const len = Math.max(close ? near : g.gap / 2, r);
        c.globalAlpha = (close ? 0.25 + lit * 0.75 : 0.7) * full;
        c.strokeStyle = close ? "#ff7a59" : "#2f7ba4";
        c.lineWidth = close ? 3 : wide;
        c.beginPath();
        c.moveTo(g.x + Math.cos(g.a) * r * 0.8, g.y + Math.sin(g.a) * r * 0.8);
        c.lineTo(g.x + Math.cos(g.a) * len, g.y + Math.sin(g.a) * len);
        c.stroke();
      }
      c.globalAlpha = full;
      c.strokeStyle = lit ? "#ffffff" : "#34415c";
      c.lineWidth = wide;
      c.beginPath();
      c.arc(g.x, g.y, r, g.a + 0.42, g.a + 5.863);
      c.stroke();
    }
  }
  function tick(now: number) {
    frame = 0;
    draw(Math.min(0.05, (now - last) / 1000));
    last = now;
    run();
  }
  function run() { if (!frame && visible && !document.hidden && !calm.matches) frame = requestAnimationFrame(tick); }

  const spot = (e: MouseEvent) => { const box = hero.getBoundingClientRect(); return { x: e.clientX - box.left, y: e.clientY - box.top }; };
  on(hero, "pointermove", (e) => { if (e.pointerType !== "touch") pointer = (e.target as Element).closest(".trial") ? null : spot(e); });
  on(hero, "pointerleave", () => { pointer = null; });
  on(hero, "click", (e) => {
    if ((e.target as Element).closest(".trial, a")) return;
    const { x, y } = spot(e);
    list.push({ ...ring(x, y, 16 + Math.random() * 18), born: calm.matches ? 1 : 0 });
    if (list.length > 44) list.shift();
    flash = Math.max(flash, 0.35);
    if (calm.matches) draw(0);
  });
  on(document, "visibilitychange", run);
  on(calm, "change", run);
  const seen = new IntersectionObserver((e) => { visible = e.at(-1)!.isIntersecting; run(); });
  const sized = new ResizeObserver(size);
  seen.observe(hero);
  sized.observe(hero);
  size();
  run();
  return () => { cancelAnimationFrame(frame); seen.disconnect(); sized.disconnect(); visible = false; };
};

/* ---------- 1. project ---------- */
const job: Part = (home, on) => {
  const box = $('[data-demo="job"]', home), ticks = all<HTMLInputElement>("input", box), pay = all("[data-pay]", box);
  function update() {
    const done = ticks.filter((t) => t.checked).length;
    $(".dial-ring", box).style.setProperty("--v", String((done / ticks.length) * 100));
    $("#job-count", box).textContent = `${done}/${ticks.length}`;
    $("#job-say", box).textContent = done === ticks.length ? "Delivered" : done ? "In progress" : "Ready to start";
  }
  for (const t of ticks) on(t, "change", update);
  for (const b of pay) on(b, "click", () => {
    press(pay, b);
    const hourly = b.dataset.pay === "hour";
    $("#job-budget", box).textContent = hourly ? "₹1,500 an hour" : "₹1,80,000";
    $("#job-time", box).textContent = hourly ? "30 hours a week" : "4 weeks";
  });
  update();
};

/* ---------- 2. introduction and week ---------- */
const link: Part = (home, on) => {
  const box = $('[data-demo="link"]', home), range = $<HTMLInputElement>("input", box), stages = all(".stages li", box), hint = $(".hint", box);
  function update() {
    const v = Number(range.value);
    box.style.setProperty("--v", String(v));
    box.classList.toggle("is-done", v === 100);
    stages.forEach((s, i) => s.classList.toggle("on", v >= [20, 60, 100][i]!));
    hint.textContent = v === 100 ? "Connected" : v ? "Keep going" : "Drag to introduce them";
    range.setAttribute("aria-valuetext", v === 100 ? "Connected, commission earned" : v >= 60 ? "Meeting held" : v >= 20 ? "Introduced" : "Not introduced yet");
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
    const b = button("", r === 2 ? "eve" : "");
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
    const bar = el("p", `Fit ${fit(d)} of 100`, "fit");
    bar.append(el("i"));
    bar.style.setProperty("--v", String(fit(d)));
    const next = button(`Next prospect (${i + 1} of 10)`);
    on(next, "click", () => { show((i + 1) % 10); $("button", card).focus({ preventScroll: true }); });
    const parts: Child[] = [
      el("h3", name), el("p", `${KINDS[kind]}, ${staff.toLocaleString("en-IN")} people`), bar,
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
    $(".dial-ring", box).style.setProperty("--v", String((count / PITCHES.length) * 100));
    $("#deck-count", box).textContent = String(count);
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
