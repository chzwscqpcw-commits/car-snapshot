// End-to-end check of how a number plate travels through the site (#174).
//
// Plates live in the URL fragment (/mot-check#vrm=AB12CDE), which the browser
// never sends to a server. That only holds while every entry point — hero
// search, quick-link pills, direct links, old ?vrm= links, the homepage,
// booking, the MOT box in blog articles, MOT reminders and the carVertical
// hand-off — keeps reading and writing the fragment. Unit tests can't see any
// of that, so this drives a real browser against a production build.
//
//   npm run build && npx next start -p 3123   (in one shell)
//   npm run test:e2e                          (in another)
//
// Self-contained and safe to run anywhere:
// - /api/lookup is answered from a fixture, so no DVLA/MOT keys are needed
//   and no real lookup is made;
// - every request that leaves our own origin is blocked — no GA hits, and
//   the /go redirect to carVertical is read, never followed (a followed
//   redirect once banked a real affiliate click);
// - /api/event is answered locally, so nothing reaches site_events.
//
// Env: E2E_BASE_URL (default http://localhost:3123), CHROME_PATH.

import { readFileSync, existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const BASE = (process.env.E2E_BASE_URL ?? "http://localhost:3123").replace(/\/$/, "");
const PLATE = "AB12CDE";
const LOOKUP = readFileSync(new URL("./fixtures/lookup-AB12CDE.json", import.meta.url), "utf8");

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
].filter(Boolean);
const chrome = CHROME_PATHS.find((p) => existsSync(p));
if (!chrome) {
  console.error("No Chrome found — set CHROME_PATH.");
  process.exit(1);
}

// /go treats a headless user agent as a bot, so present as desktop Chrome.
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ["--no-sandbox"],
});

/** Every request to our own server whose URL — or Referer — carried the plate. */
const leaks = [];
/** Plates sent to /api/lookup (in the POST body, where they belong). */
const lookups = [];
/** Plates sent to /api/saved-cars (POST body too). */
const saves = [];
/** Events posted to /api/event, as { type, payload } (only readable when a check turns sendBeacon off). */
const events = [];
const NO_COMPARABLES = JSON.stringify({
  ebayMedian: null, ebayQ1Price: null, ebayQ3Price: null, ebayListingCount: 0, ebayMinPrice: null, ebayMaxPrice: null,
  ebayTotalListings: null, ebayDominantTransmission: null, ebayDominantBodyType: null, ebayYearWidened: false,
  ebayYearTolerance: null, cacheMedian: null, cacheEntryCount: 0, marketcheckMedian: null, marketcheckQ1: null,
  marketcheckQ3: null, marketcheckListingCount: 0, marketcheckSource: null, sources: [],
});
/** What /api/lookup answers. The save-card check swaps in dates that are always ahead of today. */
let lookupBody = LOOKUP;
let failures = 0;

function report(name, ok, detail = "") {
  if (!ok) failures++;
  console.log(`${ok ? "✓" : "✗"} ${name}${!ok && detail ? `  — ${detail}` : ""}`);
}

async function newPage() {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 900 });
  await page.setUserAgent(UA);
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const url = req.url();
    if (!url.startsWith(BASE)) {
      if (url.startsWith("data:") || url.startsWith("blob:")) return req.continue();
      return req.abort();
    }
    // Chrome reports the URL with its fragment, but never sends that part.
    const sent = url.split("#")[0];
    if (sent.includes(PLATE)) leaks.push(sent.slice(BASE.length));
    // A ?vrm= address leaks mostly through Referer: every request the page
    // makes sends it. (Browsers strip the fragment from Referer.)
    const referer = req.headers()["referer"] ?? "";
    if (referer.includes(PLATE)) leaks.push(`referer ${referer.replace(BASE, "")} -> ${sent.slice(BASE.length)}`);
    const path = new URL(url).pathname;
    if (path === "/api/lookup") {
      lookups.push(JSON.parse(req.postData() ?? "{}").vrm);
      return req.respond({ status: 200, contentType: "application/json", body: lookupBody });
    }
    // The valuation tool asks for market comparables; none, as in mot-outage.mjs.
    if (path === "/api/valuation") return req.respond({ status: 200, contentType: "application/json", body: NO_COMPARABLES });
    if (path === "/api/saved-cars") {
      saves.push(JSON.parse(req.postData() ?? "{}").vrm);
      return req.respond({ status: 200, contentType: "application/json", body: '{"ok":true,"status":"created"}' });
    }
    if (path === "/api/event") {
      try {
        events.push(JSON.parse(req.postData() ?? ""));
      } catch {
        // A beacon's body isn't readable here; only the save-card check needs it.
      }
      return req.respond({ status: 204 });
    }
    return req.continue();
  });
  return page;
}

/** Poll `fn` in the page until it returns truthy, or give up. */
async function until(page, fn, timeout = 15000, ...args) {
  try {
    await page.waitForFunction(fn, { timeout, polling: 200 }, ...args);
    return true;
  } catch {
    return false;
  }
}

const landingGone = () => !document.querySelector("[data-plate-landing]");
const bodyMatches = (src) => new RegExp(src, "i").test(document.body.innerText);

async function check(name, fn) {
  let page;
  try {
    page = await newPage();
    await fn(page);
  } catch (err) {
    report(name, false, err instanceof Error ? err.message : String(err));
  } finally {
    await page?.close().catch(() => {});
  }
}

// 1. Hero search on a tool page -> fragment URL + result; Back -> landing.
await check("hero search", async (page) => {
  await page.goto(`${BASE}/mot-check`, { waitUntil: "networkidle0" });
  await page.type('input[placeholder^="Enter reg"]', PLATE);
  await page.keyboard.press("Enter");
  const shown = await until(page, (plate) => location.hash === `#vrm=${plate}` && !document.querySelector("[data-plate-landing]"), 15000, PLATE);
  report("hero search -> /mot-check#vrm= result", shown && (await until(page, bodyMatches, 15000, "VAUXHALL|ASTRA")), page.url());

  await page.goBack();
  const back = await until(page, () => location.hash === "" && !!document.querySelector("[data-plate-landing]") && !document.documentElement.hasAttribute("data-plate"));
  report("back -> landing again", back, page.url());
});

// 2. A direct fragment link hides the landing before hydration (no flash),
//    then renders the result; its quick-link pills keep the fragment form.
await check("direct link", async (page) => {
  await page.goto(`${BASE}/mileage-check#vrm=${PLATE}`, { waitUntil: "domcontentloaded" });
  const early = await page.evaluate(() => {
    const el = document.querySelector("[data-plate-landing]");
    return {
      flag: document.documentElement.hasAttribute("data-plate"),
      landingVisible: el ? getComputedStyle(el).display !== "none" : false,
    };
  });
  report("direct #vrm= link: landing hidden before hydration", early.flag && !early.landingVisible, JSON.stringify(early));
  report("direct #vrm= link: result renders", (await until(page, landingGone)) && (await until(page, bodyMatches, 15000, "mileage")));

  const pill = `a[href="/tax-check#vrm=${PLATE}"]`;
  const hasPill = await until(page, (sel) => !!document.querySelector(sel), 10000, pill);
  report("quick-link pill uses the fragment", hasPill);
  if (hasPill) {
    await page.click(pill);
    const ok = await until(page, (plate) => location.pathname === "/tax-check" && location.hash === `#vrm=${plate}` && !document.querySelector("[data-plate-landing]"), 15000, PLATE);
    report("pill -> tax result", ok, page.url());
  }
});

// 3. Old ?vrm= links (sent emails, the partner widget) still work and are
//    rewritten to the fragment.
await check("legacy link", async (page) => {
  await page.goto(`${BASE}/ulez-check?vrm=${PLATE}`, { waitUntil: "domcontentloaded" });
  const ok = await until(page, (plate) => location.search === "" && location.hash === `#vrm=${plate}`, 15000, PLATE);
  report("legacy ?vrm= -> migrated to #vrm=", ok && (await until(page, landingGone)), page.url());
});

// 4. The homepage runs its own inline lookup and then resets the address.
for (const [name, path] of [["homepage #vrm=", `/#vrm=${PLATE}`], ["homepage legacy ?vrm=", `/?vrm=${PLATE}`]]) {
  await check(name, async (page) => {
    await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
    const looked = await until(page, bodyMatches, 20000, "VAUXHALL|ASTRA");
    const reset = await until(page, () => location.search === "" && location.hash === "");
    report(`${name} -> lookup, then address reset`, looked && reset, page.url());
  });
}

// 5. Booking and MOT reminders pre-fill from the fragment. With a plate and
//    a service type, the wizard skips to step 3 (location) and looks the car
//    up in the background — the plate itself isn't on screen at that step.
await check("booking", async (page) => {
  const before = lookups.length;
  await page.goto(`${BASE}/booking?type=mot&source=e2e#vrm=${PLATE}`, { waitUntil: "domcontentloaded" });
  const atStep3 = await until(page, () => !!document.querySelector('input[placeholder^="e.g. SW1A"]'));
  // The lookup is a background fetch after step 3 renders — wait for it rather
  // than reading the list the instant step 3 appears (a race on fast runners).
  const deadline = Date.now() + 10000;
  while (!lookups.slice(before).includes(PLATE) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200));
  const looked = lookups.slice(before).includes(PLATE);
  report("booking pre-fills the plate (skips to step 3)", atStep3 && looked, JSON.stringify({ atStep3, looked }));
});

// 5b. The MOT box in a blog article, mid-article and at the foot. Both open
//     the wizard at the price step with the plate in the fragment and their
//     own source; the box is recorded as seen and as used under that source,
//     and no event carries the plate. The "no reg to hand" link reaches the
//     same step with no car and no lookup.
const MOT_POST = "/blog/driving-without-an-mot-penalties";
const waitFor = async (fn, timeout = 10000) => {
  const deadline = Date.now() + timeout;
  while (!fn() && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200));
  return fn();
};
const atPriceStep = () => !!document.querySelector('input[placeholder^="e.g. SW1A"]');
for (const [placement, source] of [["inline", "blog-mot-inline"], ["foot", "blog-mot-foot"]]) {
  await check(`blog MOT box (${placement})`, async (page) => {
    // Beacons can't be read here, so events go by fetch for this check.
    await page.evaluateOnNewDocument(() => {
      navigator.sendBeacon = () => false;
    });
    events.length = 0;
    const before = lookups.length;
    await page.goto(BASE + MOT_POST, { waitUntil: "networkidle0" });
    const box = `[data-blog-mot-booking="${placement}"]`;
    if (!(await until(page, (s) => !!document.querySelector(s), 10000, box))) {
      report(`blog ${placement} box is on an MOT post`, false);
      return;
    }
    const partnerLinks = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")).filter((h) => /bookmygarage|awin1\.com/i.test(h)));
    report(`blog ${placement}: the article has no link to the partner`, partnerLinks.length === 0, JSON.stringify(partnerLinks));

    await page.$eval(box, (el) => el.scrollIntoView({ block: "center" }));
    const seen = await waitFor(() => events.some((e) => e.type === "booking_entry_impression" && e.payload?.source === source));
    report(`blog ${placement} box is recorded as seen`, seen);

    await page.type(`${box} input`, "ab12 cde");
    await page.keyboard.press("Enter");
    const arrived = await until(page, (plate, src) => {
      const q = new URLSearchParams(location.search);
      return location.pathname === "/booking" && q.get("type") === "mot" && q.get("source") === src && !q.has("vrm") && location.hash === `#vrm=${plate}`;
    }, 15000, PLATE, source);
    const step3 = arrived && (await until(page, atPriceStep));
    const looked = await waitFor(() => lookups.slice(before).includes(PLATE));
    report(`blog ${placement} box -> /booking price step, plate in the fragment`, arrived && step3 && looked, `${page.url()} ${JSON.stringify({ step3, looked })}`);

    const used = events.some((e) => e.type === "booking_entry_click" && e.payload?.source === source && e.payload?.has_reg === true);
    const started = await waitFor(() => events.some((e) => e.type === "booking_wizard_start" && e.payload?.source === source && e.payload?.prefilled_vrm === true));
    report(`blog ${placement} box: used and wizard start share the source`, used && started, JSON.stringify({ used, started }));
    report(`blog ${placement} box: no event carries the plate`, !JSON.stringify(events).includes(PLATE));
  });
}

await check("blog MOT box (no reg)", async (page) => {
  const before = lookups.length;
  await page.goto(BASE + MOT_POST, { waitUntil: "networkidle0" });
  const link = '[data-blog-mot-booking="inline"] a[href*="noreg=1"]';
  if (!(await until(page, (s) => !!document.querySelector(s), 10000, link))) {
    report("blog box offers a way through without a reg", false);
    return;
  }
  await page.$eval(link, (a) => a.click());
  const arrived = await until(page, () => location.pathname === "/booking" && new URLSearchParams(location.search).get("source") === "blog-mot-inline" && location.hash === "");
  const step3 = arrived && (await until(page, atPriceStep));
  report("blog box without a reg -> /booking price step, no lookup", arrived && step3 && lookups.length === before, `${page.url()} ${JSON.stringify({ step3, lookups: lookups.length - before })}`);
});

// 5c. The insurance card inside the insurance articles: one card, after the
//     section named for each post, recorded as seen with its
//     own context and the article, linking through /go with the same context.
//     An MOT post that mentions insurance shows none.
for (const [post, anchor] of [
  ["car-insurance-groups-explained", "what-the-bands-look-like-in-practice"],
  ["why-car-insurance-so-expensive-2026", "the-biggest-lever-shop-around"],
]) {
  await check(`blog insurance card (${post})`, async (page) => {
    await page.evaluateOnNewDocument(() => {
      navigator.sendBeacon = () => false;
    });
    events.length = 0;
    await page.goto(`${BASE}/blog/${post}`, { waitUntil: "networkidle0" });
    const cards = await page.$$("[data-insurance-card]");
    report(`blog insurance card (${post}): exactly one`, cards.length === 1, String(cards.length));
    if (cards.length !== 1) return;
    const placed = await page.evaluate((id) => {
      const card = document.querySelector("[data-blog-insurance-card]");
      const h = document.getElementById(id);
      if (!card || !h) return null;
      // The card comes after the anchor heading, with no other <h2> in between.
      const after = !!(h.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING);
      const h2s = [...document.querySelectorAll(".blog-content h2")];
      const next = h2s[h2s.indexOf(h) + 1];
      const beforeNext = !next || !!(card.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING);
      return { after, beforeNext, heading: card.querySelector("h3")?.textContent };
    }, anchor);
    report(`blog insurance card (${post}): follows its section`, !!placed && placed.after && placed.beforeNext, JSON.stringify(placed));
    if (post === "car-insurance-groups-explained") {
      // Moved up on 2 Dec 2026: below the mid-article reg box, above "Cheapest cars to insure".
      const order = await page.evaluate(() => {
        const card = document.querySelector("[data-blog-insurance-card]");
        const box = document.getElementById("check-vehicle"); // the mid-article reg box (ConversionWidget)
        const cheapest = [...document.querySelectorAll(".blog-content h2")].find((h) => h.textContent.startsWith("Cheapest cars to insure"));
        if (!card || !box || !cheapest) return { card: !!card, box: !!box, cheapest: !!cheapest };
        const follows = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
        return { afterBox: follows(box, card), beforeCheapest: follows(card, cheapest) };
      });
      report(`blog insurance card (${post}): after the reg box, before "Cheapest cars to insure"`, order.afterBox === true && order.beforeCheapest === true, JSON.stringify(order));
    }
    report(`blog insurance card (${post}): the approved generic heading`, placed?.heading === "Compare car insurance quotes", String(placed?.heading));
    const href = await page.$eval("[data-insurance-card] a[href^='/go/']", (a) => a.getAttribute("href"));
    report(`blog insurance card (${post}): links through /go with its context and the article`, href === `/go/rvu-car?ctx=blog-insurance-inline&from=${post}`, String(href));
    await page.$eval("[data-insurance-card]", (el) => el.scrollIntoView({ block: "center" }));
    const seen = await waitFor(() => events.some((e) => e.type === "partner_impression" && e.payload?.click_context === "blog-insurance-inline" && e.payload?.post === post));
    report(`blog insurance card (${post}): recorded as seen with its context and the article`, seen, JSON.stringify(events.slice(-3)));
    report(`blog insurance card (${post}): no event carries the plate`, !JSON.stringify(events).includes(PLATE));
  });
}
await check("blog insurance card (MOT post: none)", async (page) => {
  await page.goto(BASE + MOT_POST, { waitUntil: "networkidle0" });
  const n = (await page.$$("[data-insurance-card]")).length;
  report("an MOT post that mentions insurance shows no insurance card", n === 0, String(n));
});

await check("mot reminder", async (page) => {
  await page.goto(`${BASE}/mot-reminder#vrm=${PLATE}`, { waitUntil: "domcontentloaded" });
  const ok = await until(page, (plate) =>
    [...document.querySelectorAll("input")].some((i) => i.value.replace(/\s/g, "").toUpperCase() === plate), 15000, PLATE);
  report("MOT reminder pre-fills the plate", ok);
});

// 5b. Save a car for alerts: one tap, then an email. The plate travels to
//     /api/saved-cars in the POST body, never in the address.
//     Step two is under test (save_alert_step_v1), so both arms are driven,
//     each pinned through the framework's own sticky key. Checked per arm:
//     the step shown is that arm's, seeing it marks the session exposed, and
//     car_saved carries the arm (the test's conversion). CI has no push key,
//     so both arms are in their email state here.
const EXPERIMENT = "save_alert_step_v1";
const EMAIL = "e2e@example.com";
const isoIn = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
// The fixture's own dates go stale; the dated arm leads with the car's next
// date, so give it an MOT that is always four months off (and tax later).
const MOT_DUE = isoIn(120);
const datedLookup = (() => {
  const json = JSON.parse(LOOKUP);
  const vehicle = json.data ?? json;
  vehicle.motExpiryDate = MOT_DUE;
  vehicle.taxDueDate = isoIn(200);
  return JSON.stringify(json);
})();
const motDueLabel = new Date(`${MOT_DUE}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

for (const arm of ["control", "dated"]) {
  lookupBody = datedLookup;
  await check(`save car (${arm})`, async (page) => {
    await page.evaluateOnNewDocument((key, value, remembered) => {
      // Pages share one browser profile: forget the other arm's save, or
      // this card would open on "Alerts on" with nothing left to test.
      if (!sessionStorage.getItem("e2e-fresh")) {
        localStorage.removeItem("fpc-car-alerts");
        localStorage.removeItem("fpc-my-vehicles");
        // The control types its address; the dated arm is a returning
        // visitor, whose remembered address should already be in the field.
        if (remembered) localStorage.setItem("fpc-alert-email", remembered);
        else localStorage.removeItem("fpc-alert-email");
        sessionStorage.setItem("e2e-fresh", "1");
      }
      localStorage.setItem(key, value);
      // Events fall back to fetch, whose body this script can read.
      navigator.sendBeacon = () => false;
    }, `experiment_${EXPERIMENT}`, arm, arm === "dated" ? EMAIL : null);
    events.length = 0;
    saves.length = 0;
    await page.goto(`${BASE}/#vrm=${PLATE}`, { waitUntil: "domcontentloaded" });
    const card = '[data-save-card="results"]';
    const sel = `${card} button`;
    const has = await until(page, (s) => !!document.querySelector(s), 20000, sel);
    report(`${arm}: save card renders on the result`, has);
    if (!has) return;
    // DOM clicks, not coordinate clicks: on a phone-sized viewport the card
    // scrolls in under the bottom share/install toast, and a coordinate click
    // lands on the toast instead (it did, on CI).
    await page.$eval(sel, (b) => b.click());
    const asks = await until(page, (c) => !!document.querySelector(`${c} input[type="email"]`), 15000, card);
    report(`${arm}: one tap saves, then asks where alerts go`, asks);
    if (!asks) return;
    const text = await page.$eval(card, (el) => el.textContent ?? "");
    const stepArm = await page.$eval(`${card} [data-alert-step]`, (el) => el.getAttribute("data-alert-step"));
    const heading = arm === "dated" ? `MOT due ${motDueLabel}` : "Where should alerts go?";
    report(`${arm}: step two is this arm's ("${heading}")`, stepArm === arm && text.includes(heading), JSON.stringify({ stepArm, text: text.slice(0, 160) }));
    // Exposure is the step on screen, not the step rendered.
    await page.$eval(`${card} [data-alert-step]`, (el) => el.scrollIntoView({ block: "center" }));
    const exposed = await until(page, (key, a) => sessionStorage.getItem(key) === a, 10000, `experiment_${EXPERIMENT}_exposed`, arm);
    const impressions = events.filter((e) => e.type === "experiment_impression" && e.payload?.experiment_id === EXPERIMENT);
    report(
      `${arm}: seeing the step records one impression for the arm`,
      exposed && impressions.length === 1 && impressions[0].payload.variant === arm && impressions[0].payload.surface === "results",
      JSON.stringify({ exposed, impressions }),
    );
    if (arm === "dated") {
      const filled = await page.$eval(`${card} input[type="email"]`, (i) => i.value);
      report("dated: the remembered address is already in the field", filled === EMAIL, filled);
    } else {
      await page.type(`${card} input[type="email"]`, EMAIL);
    }
    // A phone with the keyboard up has scrolled the field above it, so the
    // top of the card is off the screen when the save lands, and an iPhone
    // keeps the page where it is when the card shrinks (WebKit has no scroll
    // anchoring; switched off here to match). Unless the card brings itself
    // back, the owner is left looking at the section below it.
    await page.addStyleTag({ content: "*{overflow-anchor:none!important}" });
    await page.$eval(card, (el) => window.scrollBy({ top: el.getBoundingClientRect().top + 220, behavior: "instant" }));
    await page.$eval(`${card} button[type="submit"]`, (b) => b.click());
    const done = await until(page, (c) => /Alerts on for/i.test(document.querySelector(c)?.textContent ?? ""), 15000, card);
    report(`${arm}: alerts switched on, plate sent in the POST body`, done && saves.includes(PLATE), JSON.stringify({ done, saves }));
    const inView = await until(page, (c) => {
      const r = document.querySelector(c).getBoundingClientRect();
      return r.top >= 56 && r.bottom <= window.innerHeight - 90;
    }, 6000, card);
    report(`${arm}: "Alerts on" is brought back into view after the save`, inView, JSON.stringify(await page.$eval(card, (el) => el.getBoundingClientRect().top)));
    const saved = events.filter((e) => e.type === "car_saved");
    report(
      `${arm}: car_saved keeps its fields and carries the arm`,
      saved.length === 1 && saved[0].payload.surface === "results" && saved[0].payload.channel === "email" && saved[0].payload[`exp_${EXPERIMENT}`] === arm,
      JSON.stringify(saved),
    );
  });
  lookupBody = LOOKUP;
}

// 5c. A save from the value card (under a valuation) says so. The card used
//     to hide itself the moment its own save landed: on /value-my-car, where
//     it is the only save card, that left no confirmation on the page at all.
await check("save from the value card", async (page) => {
  await page.evaluateOnNewDocument((key) => {
    if (!sessionStorage.getItem("e2e-fresh")) {
      localStorage.removeItem("fpc-car-alerts");
      localStorage.removeItem("fpc-my-vehicles");
      localStorage.removeItem("fpc-alert-email");
      sessionStorage.setItem("e2e-fresh", "1");
    }
    localStorage.setItem(key, "control");
  }, `experiment_${EXPERIMENT}`);
  await page.goto(`${BASE}/value-my-car#vrm=${PLATE}`, { waitUntil: "domcontentloaded" });
  const card = '[data-save-card="valuation-result"]';
  const has = await until(page, (c) => !!document.querySelector(`${c} button`), 20000, card);
  report("value card renders under the valuation", has);
  if (!has) return;
  await page.$eval(`${card} button`, (b) => b.click());
  if (!(await until(page, (c) => !!document.querySelector(`${c} input[type="email"]`), 15000, card))) {
    report("value card: asks where alerts go", false);
    return;
  }
  await page.type(`${card} input[type="email"]`, EMAIL);
  await page.$eval(`${card} button[type="submit"]`, (b) => b.click());
  const stays = await until(page, (c) => /Alerts on for/i.test(document.querySelector(c)?.textContent ?? ""), 15000, card);
  report("value card: says alerts are on instead of vanishing", stays);
});

// 6. carVertical hand-off: the link carries no plate; clicking it puts the
//    plate in a short-lived cookie that /go turns into the partner's sub3.
await check("carVertical", async (page) => {
  const redirects = [];
  page.on("response", (res) => {
    if (res.url().includes("/go/carvertical") && res.status() === 302) redirects.push(res.headers()["location"] ?? "");
  });
  await page.goto(`${BASE}/mileage-check#vrm=${PLATE}`, { waitUntil: "domcontentloaded" });
  // The result's own box — the hidden landing content has a carVertical link
  // too (ctx=mileage-carvertical), which disappears when the result mounts.
  const sel = 'a[href^="/go/carvertical"][href*="ctx=mileage-result-carvertical"]';
  const has = await until(page, (s) => !!document.querySelector(s), 15000, sel);
  const href = has ? await page.$eval(sel, (a) => a.getAttribute("href")) : null;
  report("/go link has no plate in it", !!href && !href.includes(PLATE) && !/vrm=/i.test(href), String(href));
  if (!has) return;

  // Same tab, so the redirect is observable here (the real link opens a new one).
  await page.$eval(sel, (a) => a.removeAttribute("target"));
  await page.click(sel);
  const deadline = Date.now() + 15000;
  while (!redirects.length && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200));
  report("/go redirect pre-fills the plate from the cookie", redirects.some((loc) => loc.includes(`sub3=${PLATE}`)), JSON.stringify(redirects));
});

// The point of #174: no request to our server ever carried the plate in its
// URL or Referer — except the legacy-link pages this run opens on purpose,
// which load with ?vrm= (and send it as Referer) until they rewrite it.
const LEGACY = [`/ulez-check?vrm=${PLATE}`, `/?vrm=${PLATE}`];
const unexpected = leaks.filter((l) => !LEGACY.some((u) => l === u || l.startsWith(`referer ${u} ->`)));
report("no request to our server carried the plate in its URL or Referer", unexpected.length === 0, JSON.stringify(unexpected.slice(0, 5)));

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll plate-flow checks passed");
process.exit(failures ? 1 : 0);
