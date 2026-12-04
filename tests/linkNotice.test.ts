import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type Browser, type BrowserContextOptions, type Locator, type Page } from "playwright";
import { PREVIEW_URL } from "./globalSetup";
import en from "../src/i18n/en.json";
import zh from "../src/i18n/zh.json";
import { gotoWatched } from "../scripts/pageWatch.mjs";
import { launchBrowser } from "./siteBrowser";

/**
 * A link's notice left up while another package is tapped (Leo, 2026-12-03:
 * 「D 的链接换到 A 不出兜底提示；出错以后能用关闭关掉。」). Found on the 12f
 * preview: D's link, its notice up, package A tapped — the notice failed and
 * its fence's message stayed, with no way to close it: Retry failed again,
 * and the notice's own × was inside the part that failed.
 *
 * Real input: the mouse on a 1440 desktop, a finger on a 390 phone (D17).
 * src/store/linkNotice.test.ts holds every package's link to every switch;
 * this holds the page to it where it was seen.
 */

const DEVICES: Record<"desktop" | "phone", BrowserContextOptions> = {
  desktop: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 },
};
type Device = keyof typeof DEVICES;

const EXPECTED_TESTS = 6;
let testsRun = 0;
const filtered = process.argv.some((arg) => arg === "-t" || arg.startsWith("--testNamePattern"));
beforeEach(() => {
  testsRun += 1;
});
afterAll(() => {
  if (filtered) return;
  expect(testsRun, `${testsRun} of ${EXPECTED_TESTS} link notice tests actually ran`).toBe(EXPECTED_TESTS);
});

let browser: Browser;
beforeAll(async () => {
  browser = await launchBrowser({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
});
afterAll(async () => {
  await browser?.close();
});

async function press(page: Page, device: Device, target: Locator, what: string) {
  const box = await target.filter({ visible: true }).first().boundingBox({ timeout: 5_000 }).catch(() => null);
  if (!box) throw new Error(`nothing to press for ${what} on the ${device}`);
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (device === "desktop") await page.mouse.click(x, y);
  else await page.touchscreen.tap(x, y);
  await page.waitForTimeout(1500);
}

const packageButton = (page: Page, code: string) => page.locator(`header button[data-value="package-${code.toLowerCase()}"]`);

/** What stands: the fences failed on screen, the notice's lines, the package chosen. */
const state = (page: Page) =>
  page.evaluate(() => ({
    failed: [...document.querySelectorAll<HTMLElement>("[data-part-failed]")]
      .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === "fixed")
      .map((el) => el.getAttribute("data-part-failed")),
    notice: document.querySelectorAll("[data-share-notice-line]").length,
    noticeText: [...document.querySelectorAll("[data-share-notice-line]")].map((el) => el.textContent ?? ""),
    // The chosen segment is the one drawn in the accent (primitives.tsx; it carries no aria-pressed).
    chosen:
      [...document.querySelectorAll<HTMLElement>('header button[data-value^="package-"]')]
        .find((el) => /\bbg-accent\b/.test(el.className))
        ?.getAttribute("data-value") ?? null,
  }));

async function open(device: Device, query: string) {
  const context = await browser.newContext(DEVICES[device]);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await gotoWatched(page, `${PREVIEW_URL}/${query}&quality=low`, {
    timeout: 90_000,
    label: `linkNotice · ${expect.getState().currentTestName ?? ""}`,
  });
  await page.waitForTimeout(2000);
  return { context, page, errors };
}

describe("a link's notice left up while another package is tapped (link notice, 2026-12-03)", () => {
  for (const device of ["desktop", "phone"] as const) {
    for (const [from, to] of [
      ["D", "A"],
      ["E", "C"],
    ]) {
      it(`on a ${device}: ${from}'s link, then package ${to} — the notice stays and says what it said, nothing fails`, async () => {
        const { context, page, errors } = await open(device, `?v=2&pkg=${from}&shape=L&lang=zh`);
        const before = await state(page);
        // Its lines opened, as a reader would (the folded sentence names none).
        const toggle = page.locator("[data-share-notice-toggle]");
        if (await toggle.count()) await press(page, device, toggle, "Details");
        const opened = await state(page);
        await press(page, device, packageButton(page, to), `package ${to}`);
        const after = await state(page);
        await context.close();
        const seen = {
          before: { failed: before.failed, notice: before.notice > 0 },
          after: { failed: after.failed, chosen: after.chosen, lines: after.noticeText },
          errors,
        };
        // What was seen in the message itself: the JSON report keeps no diff.
        expect(seen, JSON.stringify(seen)).toEqual({
          before: { failed: [], notice: true },
          after: { failed: [], chosen: `package-${to.toLowerCase()}`, lines: opened.noticeText },
          errors: [],
        });
        expect(opened.notice).toBeGreaterThan(3);
      });
    }
  }

  // The fence's own Close (the quote page's has one; the notice's had none).
  for (const device of ["desktop", "phone"] as const) {
    it(`on a ${device}: the notice made to fail, its message closes with Close and the page goes on`, async () => {
      const { context, page, errors } = await open(device, "?v=2&pkg=A&lang=zh&fault=link-notice");
      const during = await state(page);
      const close = page.locator('[data-part-failed="link-notice"] button', { hasText: (zh as Record<string, string>)["quote.close"] });
      await press(page, device, close, "the message's Close");
      const closed = await state(page);
      // And the page still answers: another package, nothing failing.
      await press(page, device, packageButton(page, "B"), "package B");
      const after = await state(page);
      await context.close();
      const seen = {
        during: during.failed,
        closed: { failed: closed.failed, notice: closed.notice },
        after: { failed: after.failed, chosen: after.chosen },
        // The fault switch throws on purpose; React reports it to the console.
        errors: errors.filter((text) => !text.includes("fault") && !text.includes("part failed")),
      };
      expect(seen, JSON.stringify(seen)).toEqual({
        during: ["link-notice"],
        closed: { failed: [], notice: 0 },
        after: { failed: [], chosen: "package-b" },
        errors: [],
      });
      expect((en as Record<string, string>)["quote.close"]).toBe("Close");
    });
  }
});
