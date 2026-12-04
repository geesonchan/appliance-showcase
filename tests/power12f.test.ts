import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type Browser, type Page } from "playwright";
import { PREVIEW_URL } from "./globalSetup";
import { openWatched } from "../scripts/pageWatch.mjs";
import { launchBrowser } from "./siteBrowser";
import { swipeIntoRow } from "./swipeIntoRow";

/**
 * Item 12f on the page, with real input: the mouse at 1440, a finger at 767 and 390 (a machine picked from
 * the Appliances list there). Leo, 2026-12-01: 「写法用丙。」, 「丙新加的那一条，开头用"回路和断路器："」,
 * 「店里做法那段话，清单写全，规格卡和配置单写短的。」, 「PH36HWS 的电流改成 15A」, 「规格卡电源那一行写回路的数」;
 * 2026-12-02: Q1 「扩容那句照出，后面带上店里做法。」, Q3 「两台洗碗机写 15A。」.
 *
 * - D's L by default: the oven's group on the list has the handle line, then the circuit's own line in full;
 *   the oven's spec card (the model card's "View specs") has two power rows (the manual's, the shop's short
 *   words); the quote's line for it has both.
 * - D's L with MEM301WS picked from the oven's card: the uprate line carries the shop's half.
 * - A's L: the hood's card and the dishwasher's card say 120V · 15A.
 *
 * The desktop reads Chinese, 767 English, 390 Chinese: both languages on the page, each by a hand.
 */

const DESKTOP = { width: 1440, height: 900 };
const NARROW = { width: 767, height: 1024 };
const PHONE = { width: 390, height: 844 };
type Device = "desktop" | "narrow" | "phone";
const DEVICES: Device[] = ["desktop", "narrow", "phone"];
const LANG: Record<Device, "zh" | "en"> = { desktop: "zh", narrow: "en", phone: "zh" };

const EXPECTED_TESTS = 9;
let testsRun = 0;
const filtered = process.argv.some((arg) => arg === "-t" || arg.startsWith("--testNamePattern"));
beforeEach(() => {
  testsRun += 1;
});
afterAll(() => {
  if (filtered) return;
  expect(testsRun, `${testsRun} of ${EXPECTED_TESTS} item 12f tests actually ran`).toBe(EXPECTED_TESTS);
});

let browser: Browser;
beforeAll(async () => {
  browser = await launchBrowser({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
});
afterAll(async () => {
  await browser?.close();
});

const WORDS = {
  zh: {
    appliances: "家电",
    configure: "配置",
    close: "关闭",
    quote: "清单",
    oven: /蒸烤箱/,
    hood: /油烟机/,
    dishwasher: /洗碗机/,
    handle: /^蒸烤箱下门把手在 [0-9/-]+″$/,
    circuit: "回路和断路器：说明书写 240V 40A 专用回路；店里做法：240V 一般只有 30A、50A 两档，电器要 40A，电工一般备 50A 断路器",
    uprate: "现有回路需扩容至 50A（店里做法：240V 40A 的回路电工一般已备 50A 断路器，请电工确认）",
    cardOven: [
      ["电源（说明书）", "240V · 40A · 专线"],
      ["电源（店里做法）", "50A 断路器（240V 一般只有 30A、50A 两档）"],
    ],
    quoteOven: "电源（说明书） 240V · 40A · 电源（店里做法） 50A 断路器（240V 一般只有 30A、50A 两档）",
    card120: ["电源", "120V · 15A · 专线"],
  },
  en: {
    appliances: "Appliances",
    configure: "Configure",
    close: "Close",
    quote: "Quote",
    oven: /Steam combo oven/,
    hood: /Ventilation hood/,
    dishwasher: /Dishwasher/,
    handle: /^Steam oven lower door handle at [0-9/-]+″$/,
    circuit: "Circuit and breaker: its manual, 240V 40A dedicated circuit; shop practice: 240V circuits come in 30A and 50A, so for a 40A appliance the electrician usually fits a 50A breaker",
    uprate: "Existing circuit must be uprated to 50A (shop practice: a 240V 40A circuit usually already has a 50A breaker; have the electrician confirm)",
    cardOven: [
      ["Power (manual)", "240V · 40A · dedicated circuit"],
      ["Power (shop practice)", "50A breaker (240V circuits come in 30A and 50A)"],
    ],
    quoteOven: "Power (manual) 240V · 40A · Power (shop practice) 50A breaker (240V circuits come in 30A and 50A)",
    card120: ["Power", "120V · 15A · dedicated circuit"],
  },
};

interface Session {
  page: Page;
  touch: boolean;
  lang: "zh" | "en";
  errors: string[];
}

async function open(device: Device, pkg: string): Promise<Session> {
  const touch = device !== "desktop";
  const lang = LANG[device];
  const context = await browser.newContext(
    touch
      ? { viewport: device === "phone" ? PHONE : NARROW, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
      : { viewport: DESKTOP },
  );
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  await openWatched(page, `${PREVIEW_URL}/?v=2&pkg=${pkg}&shape=L&lang=${lang}&quality=low`, {
    gotoTimeout: 90_000,
    canvasTimeout: 60_000,
    label: `power12f · ${expect.getState().currentTestName ?? ""}`,
  });
  await page.waitForTimeout(2500);
  const s = { page, touch, lang, errors };
  const notice = page.locator("[data-share-notice-close]").filter({ visible: true });
  if (await notice.count()) await press(s, notice.first());
  return s;
}

/** The mouse on a desktop; a finger elsewhere, a model's cell swiped into its row first (tests/swipeIntoRow.ts). */
async function press(s: Session, locator: ReturnType<Page["locator"]>, wait = 1800) {
  if (s.touch) await swipeIntoRow(s.page, locator);
  await locator.scrollIntoViewIfNeeded();
  const box = (await locator.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (s.touch) await s.page.touchscreen.tap(x, y);
  else await s.page.mouse.click(x, y);
  await s.page.waitForTimeout(wait);
}

const visible = (s: Session, selector: string) => s.page.locator(selector).filter({ visible: true }).first();
const flat = (text: string) => text.replace(/\s+/g, " ").trim();

/** A machine's card: its pin label on a desktop; from the Appliances list elsewhere, the list closed after. */
async function cardOf(s: Session, slot: string, row: RegExp) {
  if (!s.touch) {
    await press(s, visible(s, `[data-pin-label="${slot}"]`), 2600);
  } else {
    await press(s, s.page.getByRole("button", { name: WORDS[s.lang].appliances, exact: true }).filter({ visible: true }).first(), 1200);
    const item = s.page.locator("[data-sheet] ul").first().locator("li > button", { hasText: row }).first();
    await item.scrollIntoViewIfNeeded();
    await press(s, item, 2600);
    const close = s.page.locator("[data-sheet]").getByRole("button", { name: WORDS[s.lang].close, exact: true }).filter({ visible: true });
    if (await close.count()) await press(s, close.first(), 1500);
  }
  await s.page.locator(`[data-model-card="${slot}"]`).filter({ visible: true }).first().waitFor({ timeout: 10_000 });
}

/** The model card closed, if it is still open (the spec card may have taken its place). */
async function closeCard(s: Session) {
  const close = s.page.locator("[data-model-card]").getByRole("button", { name: WORDS[s.lang].close, exact: true }).filter({ visible: true });
  if (await close.count()) await press(s, close.first(), 1500);
}

/**
 * The spec card's rows, [label, value], as it prints them: opened from the model card's "View specs"
 * (by its words), read in its dialog, and the dialog closed again.
 */
async function cardRows(s: Session, slot: string) {
  // By its words: the touch screens' card has the same button without `data-card-specs`.
  const specs = s.page.locator(`[data-model-card="${slot}"]`).getByRole("button", { name: s.lang === "zh" ? /查看规格/ : /View specs/ });
  await press(s, specs.filter({ visible: true }).first(), 1200);
  const dialog = s.page.locator('[role="dialog"]').filter({ visible: true }).first();
  await dialog.waitFor({ timeout: 10_000 });
  const rows = await dialog.evaluate((card) =>
    [...card.querySelectorAll<HTMLElement>("div.flex.items-baseline.justify-between")]
      .map((row) => [...row.children].map((child) => (child.textContent ?? "").replace(/\s+/g, " ").trim()))
      .filter((pair) => pair.length === 2),
  );
  await press(s, dialog.getByRole("button", { name: WORDS[s.lang].close, exact: true }).first(), 1000);
  return rows;
}

/** The checklist's group for a slot, on the List tab (the sheet's on a touch screen), each line as read. */
async function listGroup(s: Session, slot: string) {
  if (s.touch) {
    await press(s, s.page.getByRole("button", { name: WORDS[s.lang].configure, exact: true }).filter({ visible: true }).first(), 1200);
    await press(s, visible(s, '[data-sheet-tab="list"]'), 800);
  } else {
    await press(s, visible(s, '[data-right-tab="list"]'), 800);
  }
  const group = visible(s, `[data-checklist-group="${slot}"]`);
  const button = group.locator("button").first();
  if ((await button.getAttribute("aria-expanded")) !== "true") await press(s, button, 600);
  const lines = (await group.locator("ul li").allInnerTexts()).map(flat);
  if (s.touch) {
    const close = s.page.locator("[data-sheet]").getByRole("button", { name: WORDS[s.lang].close, exact: true }).filter({ visible: true });
    if (await close.count()) await press(s, close.first(), 1000);
  }
  return lines;
}

/** The quote's line for a model: its services, as the quote prints them. */
async function quoteServices(s: Session, model: string) {
  await press(s, s.page.locator("header button").filter({ hasText: WORDS[s.lang].quote }).filter({ visible: true }).first(), 1500);
  const line = s.page.locator("[data-quote-page] li").filter({ hasText: model }).first();
  await line.waitFor({ timeout: 10_000 });
  // The dd after the dt that says "Services" / 「管线要求」.
  return flat(await line.locator("dt", { hasText: s.lang === "zh" ? "管线要求" : "Services" }).locator("xpath=following-sibling::dd[1]").first().innerText());
}

describe.each(DEVICES)("item 12f, %s", (device) => {
  it("D's L by default: the list's circuit line after the handle's, the oven's card in two rows, the quote's line", async () => {
    const s = await open(device, "D");
    const w = WORDS[s.lang];
    const lines = await listGroup(s, "slot-oven");
    const at = lines.findIndex((line) => w.handle.test(line));
    const got = {
      handle: at >= 0,
      next: lines[at + 1],
      circuitLines: lines.filter((line) => line === w.circuit).length,
    };
    await cardOf(s, "slot-oven", w.oven);
    const rows = await cardRows(s, "slot-oven");
    const from = rows.findIndex(([label]) => label === w.cardOven[0][0]);
    const card = rows.slice(from, from + 2);
    await closeCard(s);
    const quote = await quoteServices(s, "PODS302B");
    await s.page.context().close();
    expect({ ...got, card, quoteHas: quote.includes(w.quoteOven), errors: s.errors }).toEqual({
      handle: true,
      next: w.circuit,
      circuitLines: 1,
      card: w.cardOven,
      quoteHas: true,
      errors: [],
    });
  });

  it("D's L, MEM301WS picked from the oven's card: the uprate line with the shop's half", async () => {
    const s = await open(device, "D");
    const w = WORDS[s.lang];
    await cardOf(s, "slot-oven", w.oven);
    await press(s, visible(s, '[data-model-card] [data-candidate="thermador-mem301ws"]'), 3000);
    const picked = await s.page.locator('[data-model-card] [data-candidate="thermador-mem301ws"][aria-pressed=true]').filter({ visible: true }).count();
    await closeCard(s);
    const lines = await listGroup(s, "slot-oven");
    await s.page.context().close();
    expect({
      picked,
      uprate: lines.filter((line) => line === w.uprate).length,
      circuit: lines.filter((line) => line === w.circuit).length,
      errors: s.errors,
    }).toEqual({ picked: 1, uprate: 1, circuit: 0, errors: [] });
  });

  it("A's L: the hood's card and the dishwasher's card say 120V · 15A", async () => {
    const s = await open(device, "A");
    const w = WORDS[s.lang];
    await cardOf(s, "slot-hood", w.hood);
    const hood = (await cardRows(s, "slot-hood")).filter(([label]) => label === w.card120[0]);
    await closeCard(s);
    await cardOf(s, "slot-dishwasher", w.dishwasher);
    const dishwasher = (await cardRows(s, "slot-dishwasher")).filter(([label]) => label === w.card120[0]);
    await s.page.context().close();
    expect({ hood, dishwasher, errors: s.errors }).toEqual({ hood: [w.card120], dishwasher: [w.card120], errors: [] });
  });
});
