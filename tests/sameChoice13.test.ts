import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { type Browser, type Page } from "playwright";
import { PREVIEW_URL } from "./globalSetup";
import { openWatched } from "../scripts/pageWatch.mjs";
import { launchBrowser } from "./siteBrowser";
import { swipeIntoRow } from "./swipeIntoRow";

/**
 * Item 13 (Leo, 2026-11-30, his six answers to its plan): tapping what is already chosen — the package, a
 * layout choice, the hood, any other machine's model — changes nothing on the page. Real input: the mouse at
 * 1440, a finger at 767 and 390 (a machine picked from the Appliances list there).
 *
 * "Nothing" is read the way the round's reproduction read it: the scene's `cabinet-layer` group is the same
 * object (the room is not built again — `<group key={layoutVersion}>`), the first pin label is the same
 * element (the labels are not built again), the camera's matrix and zoom are the same, the card that was open
 * is open, and a package switch's toast keeps its Undo (answer 6).
 *
 * - The package already chosen, tapped again: 「完全不动，卡片也不关」 and 「退回的提示留着」 (answers 1, 6).
 * - A layout choice already chosen, tapped again.
 * - The hood already chosen, tapped again in its card.
 * - The camera, two ways (answer 2): after a swap, the model now chosen tapped again leaves the camera where
 *   the swap put it, nothing faded, and closing the card then takes it to the reset view; with no swap,
 *   closing the card after such a tap moves nothing (D12). That second case is "nothing moves" on the old code
 *   too, so it cannot be red there; a break that makes every close go to the reset view turns it red.
 * - The range and the refrigerator, their model chosen again (Leo, 2026-11-30: 「选机型的挡管所有开口，前提是证明别的
 *   开口行为不变」): the camera and the room as they were — on the old code as well.
 * - And a real change still builds: another package, another choice, another model.
 */

const DESKTOP = { width: 1440, height: 900 };
const NARROW = { width: 767, height: 1024 };
const PHONE = { width: 390, height: 844 };
type Device = "desktop" | "narrow" | "phone";
const DEVICES: Device[] = ["desktop", "narrow", "phone"];

const EXPECTED_TESTS = 18;
let testsRun = 0;
const filtered = process.argv.some((arg) => arg === "-t" || arg.startsWith("--testNamePattern"));
beforeEach(() => {
  testsRun += 1;
});
afterAll(() => {
  if (filtered) return;
  expect(testsRun, `${testsRun} of ${EXPECTED_TESTS} item 13 tests actually ran`).toBe(EXPECTED_TESTS);
});

let browser: Browser;
beforeAll(async () => {
  browser = await launchBrowser({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
});
afterAll(async () => {
  await browser?.close();
});

interface Session {
  page: Page;
  touch: boolean;
  errors: string[];
}

async function open(device: Device, query: string): Promise<Session> {
  const touch = device !== "desktop";
  const context = await browser.newContext(
    touch
      ? { viewport: device === "phone" ? PHONE : NARROW, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
      : { viewport: DESKTOP },
  );
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  await page.addInitScript(() => {
    const hook = new EventTarget();
    (window as unknown as { __THREE_DEVTOOLS__: EventTarget }).__THREE_DEVTOOLS__ = hook;
    hook.addEventListener("observe", (event) => {
      const r = (event as CustomEvent).detail as { isWebGLRenderer?: boolean; render?: (s: unknown, c: unknown) => void };
      if (!r.isWebGLRenderer || !r.render) return;
      const own = r.render.bind(r);
      r.render = (scene: unknown, camera: unknown) => {
        (window as unknown as { __camera: unknown }).__camera = camera;
        (window as unknown as { __scene: unknown }).__scene = scene;
        own(scene, camera);
      };
    });
  });
  await openWatched(page, `${PREVIEW_URL}${query}`, { gotoTimeout: 90_000, canvasTimeout: 60_000, label: `sameChoice13 · ${expect.getState().currentTestName ?? ""}` });
  await page.waitForTimeout(2500);
  const s = { page, touch, errors };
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

const exactPose = (s: Session) =>
  s.page.evaluate(() => {
    const camera = (window as unknown as { __camera: { matrixWorld: { elements: number[] }; zoom: number } }).__camera;
    return [...camera.matrixWorld.elements, camera.zoom];
  });
const samePose = (a: number[], b: number[]) => a.every((n, i) => Math.abs(n - b[i]) < 1e-3);

/** Until the camera has stopped (two reads 250 ms apart alike), as cameraKeep.test.ts waits. */
async function still(s: Session) {
  let last = "";
  for (let i = 0; i < 40; i += 1) {
    await s.page.waitForTimeout(250);
    const now = (await exactPose(s)).map((n) => n.toFixed(5)).join(",");
    if (now === last) {
      await s.page.waitForTimeout(800);
      return;
    }
    last = now;
  }
  throw new Error("the camera had not stopped after 10 seconds");
}

/**
 * The page as it stands: the room's group, whether the first pin label is the one marked at the last read
 * (and it is marked again), the camera, how many cabinet meshes are drawn faded, the card, the toast.
 */
const read = (s: Session) =>
  s.page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const w = window as any;
    const layer = w.__scene?.getObjectByName?.("cabinet-layer");
    let faded = 0;
    layer?.traverse((n: any) => {
      if (n.isMesh && n.visible && n.material && !Array.isArray(n.material) && n.material.transparent && n.material.opacity <= 0.2 + 1e-6) faded += 1;
    });
    const label = document.querySelector("[data-pin-label]") as any;
    const sameLabel = label ? label.__mark13 === true : null;
    if (label) label.__mark13 = true;
    const card = [...document.querySelectorAll<HTMLElement>("[data-model-card]")].find((el) => el.getBoundingClientRect().width > 0);
    const undo = document.querySelector<HTMLElement>("[data-toast-undo]");
    return {
      room: layer?.uuid ?? null,
      sameLabel,
      faded,
      card: card?.getAttribute("data-model-card") ?? null,
      toast: document.querySelector("[data-toast]")?.getAttribute("data-toast") ?? null,
      undo: !!undo && undo.getBoundingClientRect().width > 0,
    };
  });

const pin = (s: Session, slot: string) => s.page.locator(`[data-pin-label="${slot}"]`).filter({ visible: true }).first();
const packageButton = (s: Session, id: string) => s.page.locator(`[data-segment="package"] [data-value="${id}"]`).filter({ visible: true }).first();
const chosen = (s: Session) => s.page.locator("[data-model-card] [data-candidate][aria-pressed=true]").filter({ visible: true }).first();
const otherModel = (s: Session) => s.page.locator("[data-model-card] [data-candidate][aria-pressed=false]").filter({ visible: true }).first();
const closeCard = (s: Session) => s.page.locator("[data-model-card]").getByRole("button", { name: "Close", exact: true }).filter({ visible: true }).first();
const resetButton = (s: Session) => s.page.getByRole("button", { name: "Reset view", exact: true }).filter({ visible: true }).first();

/** A machine flown to: its pin label on a desktop; from the Appliances list elsewhere, the camera let stop before the list closes. */
async function flyTo(s: Session, slot: string, row: RegExp) {
  if (!s.touch) {
    await still(s);
    await press(s, pin(s, slot));
    await still(s);
    await cardOpen(s, slot);
    return;
  }
  await press(s, s.page.getByRole("button", { name: "Appliances", exact: true }).filter({ visible: true }).first(), 1200);
  const item = s.page.locator("[data-sheet] ul").first().locator("li > button", { hasText: row }).first();
  await item.scrollIntoViewIfNeeded();
  await press(s, item, 300);
  await still(s);
  await press(s, s.page.locator("[data-sheet]").getByRole("button", { name: "Close", exact: true }).filter({ visible: true }).first(), 600);
  await still(s);
  await cardOpen(s, slot);
}

/** The machine's own card open, or the test says so plainly rather than timing out on a cell later. */
async function cardOpen(s: Session, slot: string) {
  await s.page.locator(`[data-model-card="${slot}"]`).filter({ visible: true }).first().waitFor({ timeout: 10_000 });
}

/** The Layout tab: the right panel's on a desktop, the sheet's elsewhere. */
async function layoutTab(s: Session) {
  if (s.touch) {
    await press(s, s.page.getByRole("button", { name: "Configure", exact: true }).filter({ visible: true }).first());
    await press(s, s.page.locator('[data-sheet-tab="layout"]').filter({ visible: true }).first());
  } else {
    await press(s, s.page.locator('[data-right-tab="layout"]').filter({ visible: true }).first());
  }
}
const choices = (s: Session) => s.page.locator('[data-right-panel="layout"] div.flex.rounded-2xl:not([data-segment])').filter({ visible: true });

const check = (result: { expected: unknown; raw?: unknown } & Record<string, unknown>) => {
  const { expected, raw, ...got } = result;
  expect(got, raw ? JSON.stringify(raw) : undefined).toEqual(expected);
};

const D_L = "/?v=2&pkg=D&shape=L&lang=en&quality=low";

describe.each(DEVICES)("item 13, %s", (device) => {
  it("the package already chosen, tapped again: the card stays open, the toast keeps its Undo, nothing built again", async () => {
    const s = await open(device, "/?v=2&pkg=A&shape=L&lang=en&quality=low");
    await press(s, packageButton(s, "package-d"), 2500);
    const switched = await read(s);
    await flyTo(s, "slot-hood", /hood/i);
    const before = await read(s);
    const pose = await exactPose(s);
    await press(s, packageButton(s, "package-d"), 1500);
    const after = await read(s);
    const kept = samePose(pose, await exactPose(s));
    // And another package still builds the room.
    await press(s, packageButton(s, "package-a"), 2500);
    const another = await read(s);
    await s.page.context().close();
    check({
      raw: { switched, before, after, another },
      switchLeftUndo: switched.undo,
      sameRoom: after.room === before.room,
      sameLabels: after.sameLabel,
      cameraKept: kept,
      cardOpen: after.card === "slot-hood",
      undoKept: after.undo && after.toast === before.toast,
      anotherBuilds: another.room !== after.room,
      errors: s.errors,
      expected: { switchLeftUndo: true, sameRoom: true, sameLabels: true, cameraKept: true, cardOpen: true, undoKept: true, anotherBuilds: true, errors: [] },
    });
  });

  it("a layout choice already chosen, tapped again: nothing built again, the camera where it was", async () => {
    const s = await open(device, D_L);
    await layoutTab(s);
    const group = choices(s).first();
    const active = group.locator('button[class*="bg-accent"]').first();
    const which = await active.getAttribute("data-value");
    const before = await read(s);
    const pose = await exactPose(s);
    await press(s, active, 2000);
    const after = await read(s);
    const kept = samePose(pose, await exactPose(s));
    // And the other option of the same choice still builds the room.
    await press(s, group.locator("button:not([class*='bg-accent'])").first(), 2500);
    const another = await read(s);
    await s.page.context().close();
    check({
      raw: { which, before, after, another },
      sameRoom: after.room === before.room,
      sameLabels: after.sameLabel,
      cameraKept: kept,
      anotherBuilds: another.room !== after.room,
      errors: s.errors,
      expected: { sameRoom: true, sameLabels: true, cameraKept: true, anotherBuilds: true, errors: [] },
    });
  });

  it("the hood already chosen, tapped again in its card: nothing built again, the card open, the camera where it was", async () => {
    const s = await open(device, D_L);
    await flyTo(s, "slot-hood", /hood/i);
    const before = await read(s);
    const pose = await exactPose(s);
    await press(s, chosen(s), 1500);
    await still(s);
    const after = await read(s);
    const kept = samePose(pose, await exactPose(s));
    await s.page.context().close();
    check({
      raw: { before, after },
      sameRoom: after.room === before.room,
      sameLabels: after.sameLabel,
      cameraKept: kept,
      cardOpen: after.card === "slot-hood",
      errors: s.errors,
      expected: { sameRoom: true, sameLabels: true, cameraKept: true, cardOpen: true, errors: [] },
    });
  });

  it("after a swap, the model now chosen tapped again: the camera stays at the swap's view, nothing faded; closing the card goes to the reset view", async () => {
    const s = await open(device, D_L);
    await flyTo(s, "slot-hood", /hood/i);
    const flown = await read(s);
    await press(s, otherModel(s), 300);
    await still(s);
    const swapped = await read(s);
    const swapPose = await exactPose(s);
    await press(s, chosen(s), 1500);
    await still(s);
    const tapped = await read(s);
    const tappedPose = await exactPose(s);
    await press(s, closeCard(s), 300);
    await still(s);
    const closedPose = await exactPose(s);
    await press(s, resetButton(s), 300);
    await still(s);
    const resetPose = await exactPose(s);
    await s.page.context().close();
    check({
      raw: { flown, swapped, tapped },
      swapBuilds: swapped.room !== flown.room,
      sameRoom: tapped.room === swapped.room,
      cameraAtTheSwapsView: samePose(tappedPose, swapPose),
      nothingFaded: tapped.faded,
      closedAtTheResetView: samePose(closedPose, resetPose),
      errors: s.errors,
      expected: { swapBuilds: true, sameRoom: true, cameraAtTheSwapsView: true, nothingFaded: 0, closedAtTheResetView: true, errors: [] },
    });
  });

  // Cannot be red on the old code: with no swap there was no mark for the tap to clear, and closing moved
  // nothing then as now. A break that sends every close to the reset view turns it red (the round's log).
  it("with no swap, the hood already chosen tapped again, then the card closed: the camera does not move", async () => {
    const s = await open(device, D_L);
    await flyTo(s, "slot-hood", /hood/i);
    await press(s, chosen(s), 1500);
    await still(s);
    const beforeClose = await exactPose(s);
    await press(s, closeCard(s), 300);
    await still(s);
    const afterClose = await exactPose(s);
    await s.page.context().close();
    check({ closeMovedTheCamera: !samePose(beforeClose, afterClose), errors: s.errors, expected: { closeMovedTheCamera: false, errors: [] } });
  });

  it("the range and the refrigerator, their model chosen again: the room and the camera as they were (as on the old code)", async () => {
    const s = await open(device, D_L);
    const got: Record<string, unknown> = {};
    for (const [slot, row] of [["slot-range", /Rangetop/], ["slot-fridge", /Refrigerator/]] as const) {
      await flyTo(s, slot, row);
      const before = await read(s);
      const pose = await exactPose(s);
      await press(s, chosen(s), 1500);
      await still(s);
      const after = await read(s);
      got[slot] = { sameRoom: after.room === before.room, cameraKept: samePose(pose, await exactPose(s)), cardOpen: after.card === slot };
      await press(s, closeCard(s), 300);
      await still(s);
      // Closing a card moves no camera (D12): on a desktop the next machine's label can stand off the screen
      // (the refrigerator's at x = -228 after the range), so the room is put back in view as a person would.
      if (!s.touch) {
        await press(s, resetButton(s), 300);
        await still(s);
      }
    }
    await s.page.context().close();
    const same = { sameRoom: true, cameraKept: true, cardOpen: true };
    check({ ...got, errors: s.errors, expected: { "slot-range": same, "slot-fridge": same, errors: [] } });
  });
});
