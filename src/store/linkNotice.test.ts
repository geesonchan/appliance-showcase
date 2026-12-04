import { describe, expect, it, vi } from "vitest";
import { APPLIANCE_BY_ID } from "../data/catalogue";
import { recordHoodModel } from "../data/hoodMount";
import type { LayoutShape } from "../data/layoutShape";
import { DEFAULT_PACKAGE, PACKAGES } from "../data/packages";
import { resetRoom } from "../data/testRoom";
import { sayWith, translate, type Lang } from "../i18n";
import { Fence, partFailedNow } from "../ui/PartFence";
import { noticeLineTexts } from "../ui/shareNoticeText";
import { kitchenNow, openSharedLink } from "./openLink";
import { LINK_FIELDS, modelFieldsOf, noticeItemKey, writeLink, type Say } from "./shareLink";
import { useAppStore, type NoticeLine } from "./useAppStore";

/**
 * The link's notice says every line, whatever the page is switched to while
 * it is up (Leo, 2026-12-03: 「每个套餐的不完整链接换到别的套餐和形状，每一行中英文都写得出
 * 来」). Found on the 12f preview: D's link left up, package A tapped — the
 * notice named D's openings by the slots of the room now standing, A's, found
 * none for D's coffee machine and failed (machineLabel.ts, `SLOT_BY_ID`).
 *
 * What each line says is taken as the page said it when the link opened —
 * the room the link built standing — and must be said the same after each
 * switch the notice stays up through, in both languages.
 */

const store = () => useAppStore.getState();
const OPENED = useAppStore.getState();

function freshPage() {
  recordHoodModel(APPLIANCE_BY_ID[DEFAULT_PACKAGE.defaultSelection["slot-hood"]!], DEFAULT_PACKAGE.id);
  resetRoom();
  useAppStore.setState(OPENED, true);
}

const PACKAGE_IDS = PACKAGES.filter((entry) => entry.available).map((entry) => entry.id);
const SHAPES: LayoutShape[] = ["L", "one-wall", "U"];
const LANGS: Lang[] = ["zh", "en"];
const sayIn = (lang: Lang): Say => (key, vars) => sayWith((k, v) => translate(lang, k, v), key, vars);

/**
 * The lines as ShareNotice said them before this round, read while the link's
 * own room stands: the reference each later reading is held to.
 */
function asOpened(notice: NoticeLine[], say: Say): string[] {
  return [
    say("share.notice.except"),
    ...notice.map((line) => {
      const field = LINK_FIELDS.find((candidate) => candidate.name === line.field)!;
      return say(`share.notice.${line.kind}`, {
        item: say(noticeItemKey(line.field, line.to)),
        from:
          line.kind === "catalogue"
            ? (line.from ?? "")
            : line.kind === "fit" && line.from !== undefined
              ? field.show(line.from, say)
              : "",
        to: field.show(line.to, say),
      });
    }),
  ];
}

/** Each link to try: a package's link cut to its version, package, shape and language; and each with one opening's model left out. */
function links(): { name: string; search: string }[] {
  const out: { name: string; search: string }[] = [];
  for (const packageId of PACKAGE_IDS) {
    const code = PACKAGES.find((entry) => entry.id === packageId)!.code;
    for (const shape of SHAPES) {
      out.push({ name: `${code} ${shape}, cut`, search: `?v=2&pkg=${code}&shape=${shape}&lang=zh` });
      freshPage();
      store().setPackageId(packageId);
      store().setLayoutShape(shape);
      if (store().layoutParams.shape !== shape) continue;
      const full = writeLink(kitchenNow());
      for (const field of modelFieldsOf(packageId, shape)) {
        const query = new URLSearchParams(full);
        if (!query.has(field.name)) continue;
        query.delete(field.name);
        out.push({ name: `${code} ${shape}, no ${field.name}`, search: `?${query.toString()}` });
      }
    }
  }
  return out;
}

/** Each switch to make with the notice up: every other package, then each shape in it; and the link's package in each other shape. */
function switches(fromPackage: string): { name: string; run: () => void }[] {
  const out: { name: string; run: () => void }[] = [];
  for (const packageId of PACKAGE_IDS) {
    for (const shape of SHAPES) {
      if (packageId === fromPackage && shape === store().layoutParams.shape) continue;
      out.push({
        name: `${packageId} ${shape}`,
        run: () => {
          if (packageId !== store().packageId) store().setPackageId(packageId);
          if (shape !== store().layoutParams.shape) store().setLayoutShape(shape);
        },
      });
    }
  }
  return out;
}

describe("the link's notice says every line after a switch (link notice, 2026-12-03)", () => {
  const cases = links();
  /** Switches the notice stayed up through, over every link: each one read in both languages. */
  let checked = 0;

  it("tries every package's cut link and every opening left out (the list is not empty)", () => {
    expect(cases.filter((entry) => entry.name.endsWith(", cut")).length).toBe(PACKAGE_IDS.length * SHAPES.length);
    expect(cases.length).toBeGreaterThan(PACKAGE_IDS.length * SHAPES.length * 4);
  });

  for (const link of cases) {
    it(`${link.name}: each line the same in Chinese and English after each switch it stays up through`, () => {
      freshPage();
      openSharedLink(link.search);
      const opened = store().toast;
      expect(Array.isArray(opened?.notice), "the link opens with a notice").toBe(true);
      const lines = opened!.notice as NoticeLine[];
      const expected = Object.fromEntries(LANGS.map((lang) => [lang, asOpened(lines, sayIn(lang))]));
      const fromPackage = store().packageId;
      const fromShape = store().layoutParams.shape;
      const failures: string[] = [];
      let stayed = 0;
      for (const target of switches(fromPackage)) {
        // From the link as it opened, each time.
        freshPage();
        openSharedLink(link.search);
        expect([store().packageId, store().layoutParams.shape]).toEqual([fromPackage, fromShape]);
        target.run();
        const toast = store().toast;
        // A switch that grows a wall puts its own message in the notice's place.
        if (!toast || !Array.isArray(toast.notice)) continue;
        if (JSON.stringify(toast.notice) !== JSON.stringify(lines)) {
          failures.push(`${target.name}: the notice up is not the link's`);
          continue;
        }
        stayed += 1;
        for (const lang of LANGS) {
          let said: string[];
          try {
            said = noticeLineTexts(toast, sayIn(lang));
          } catch (error) {
            failures.push(`${target.name} ${lang}: threw ${(error as Error).message}`);
            continue;
          }
          if (JSON.stringify(said) !== JSON.stringify(expected[lang])) {
            failures.push(`${target.name} ${lang}: ${JSON.stringify(said)} != ${JSON.stringify(expected[lang])}`);
          }
        }
      }
      checked += stayed;
      // Every failure in the message itself: the JSON report keeps no diff.
      expect(failures, `${failures.length} failed:\n${failures.join("\n")}\n`).toEqual([]);
    });
  }

  // Some links' every switch grows a wall and puts its own message up (C on
  // one wall): nothing to read there. Over all of them, most switches keep
  // the notice, or this file checked nothing.
  it("read the notice after many switches, over all the links", () => {
    // 565 on the first full run (2026-12-03): the switches are the store's own, the same before and after the fix.
    expect(checked).toBeGreaterThan(cases.length * 4);
  });

  it("D's cut link, then package A: the notice stays up and names D's coffee machine as it did", () => {
    freshPage();
    openSharedLink("?v=2&pkg=D&shape=L&lang=zh");
    const before = noticeLineTexts(store().toast!, sayIn("zh"));
    store().setPackageId(PACKAGES.find((entry) => entry.code === "A")!.id);
    const toast = store().toast!;
    expect(Array.isArray(toast.notice)).toBe(true);
    expect(noticeLineTexts(toast, sayIn("zh"))).toEqual(before);
    expect(noticeLineTexts(toast, sayIn("en")).length).toBe(before.length);
  });
});

/**
 * The fence's Close clears the mark that the part failed (Leo, 2026-12-03:
 * 「关闭以后把出错的标记一起清掉，加测试守。」). The link notice's fence goes with
 * the notice when it is closed, and until this round its mark stayed set after
 * it (PartFence.tsx, `failedNow`); only the 3D scene's mark is read on the page
 * now, so nothing showed it.
 */
describe("the link notice's fence, closed", () => {
  const failingNotice = (onClose: () => void) => {
    const fence = new Fence({ part: "link-notice", retryOn: "test|1", onClose, children: null });
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    fence.componentDidCatch(new Error("failing on purpose"));
    quiet.mockRestore();
    fence.state = { failed: true, attempt: 0 };
    return fence;
  };

  it("the message it draws closes through the fence, not past it", () => {
    const fence = failingNotice(() => undefined);
    const drawn = fence.render() as { props: { onClose?: () => void } };
    expect(drawn.props.onClose).toBe(fence.close);
    fence.close();
  });

  it("closed, the link notice no longer stands failed, and the notice is closed", () => {
    const closed: string[] = [];
    const fence = failingNotice(() => closed.push("closed"));
    expect(partFailedNow("link-notice")).toBe(true);
    fence.close();
    expect(partFailedNow("link-notice")).toBe(false);
    expect(closed).toEqual(["closed"]);
  });
});
