/**
 * Item 13 (Leo, 2026-11-30, his six answers): tapping what is already chosen — the package, a layout choice,
 * the hood — builds nothing again. Written in a copy for the formal plan, run on the old code to be red first;
 * not merged.
 *
 * What a tap must leave as it was: the room's version (`layoutVersion`, the key the scene, the pins, the
 * dimension lines, the left panel, the spec card and the lists are rebuilt on), the models, the layout's
 * figures, the card that is open (answer 1: 「完全不动，卡片也不关」) and the toast — the Undo a package switch
 * leaves among them (answer 6: 「退回的提示留着」). The camera's mark after a swap (answer 2) lives in
 * CameraRig and is held by the browser test.
 *
 * The layout choices are the nine the Layout tab offers as buttons. The sliders are not tapped here: they are
 * checked, not mended, this round (answer 4).
 *
 * Every other opening (Leo, 2026-11-30: 「选机型的挡管所有开口，前提是证明别的开口行为不变」): its card open, the model
 * already chosen chosen again — the range, the oven tower, the refrigerator and every other opening the room has.
 * These were green on the old code (8b5c5fd) before the guard went in: the guard leaves them as they were.
 *
 * And so the tests cannot pass by freezing the page, a real change still builds: another package, another
 * choice, another hood.
 *
 * Every package in each shape it opens in, as packageSwitchNotice.test.ts stands its rooms.
 */
import { chai, describe, expect, it } from "vitest";
import { APPLIANCE_BY_ID } from "../data/catalogue";
import { candidatesFor } from "../data/candidates";
import { recordHoodModel } from "../data/hoodMount";
import * as packages from "../data/packages";
import * as room from "../data/room";
import { resetRoom } from "../data/testRoom";
import { useAppStore } from "./useAppStore";

// Every changed field printed whole, so each red names what moved.
chai.config.truncateThreshold = 0;

const store = () => useAppStore.getState();
const OPENED = useAppStore.getState();
const CODES = ["A", "B", "C", "D", "E"] as const;
const SHAPES = ["L", "one-wall", "U"] as const;
const CHOICES = ["sinkLeg", "fridgeEnd", "fridgeEndAbuts", "cornerType", "housingStyle", "towerSide", "coffeeLeg", "hasIsland", "islandOrientation"] as const;
const pkg = (code: string) => `package-${code.toLowerCase()}`;

function freshPage() {
  recordHoodModel(APPLIANCE_BY_ID[packages.DEFAULT_PACKAGE.defaultSelection["slot-hood"]!], packages.DEFAULT_PACKAGE.id);
  resetRoom();
  useAppStore.setState({ ...OPENED }, true);
}

function standIn(shape: (typeof SHAPES)[number], code: string) {
  freshPage();
  store().setPackageId(pkg(code));
  if (shape !== "L") store().setLayoutShape(shape);
  useAppStore.setState({ toast: null });
}

/** What a tap must leave as it was. */
const looked = () => {
  const s = store();
  return { version: s.layoutVersion, selection: { ...s.selection }, params: { ...s.layoutParams }, card: s.selectedSlot, toast: s.toast };
};

/** The fields a tap changed, short enough that vitest prints them whole (empty: nothing). */
const changed = (a: ReturnType<typeof looked>, b: ReturnType<typeof looked>) =>
  (Object.keys(a) as (keyof typeof a)[])
    .filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
    .map((k) =>
      k === "version" ? `v${a.version}->${b.version}` : k === "card" ? `card ${a.card ?? "none"}->${b.card ?? "none"}` : k === "toast" ? `toast ${a.toast ? "yes" : "none"}->${b.toast ? "yes" : "none"}` : String(k),
    );

describe.each(SHAPES)("%s", (shape) => {
  describe.each(CODES)("package %s", (code) => {
    it("the package already chosen, tapped again with the hood's card open: nothing changes", () => {
      standIn(shape, code);
      store().selectSlot("slot-hood");
      const before = looked();
      store().setPackageId(pkg(code));
      expect(changed(before, looked()).join(", ")).toBe("");
    });

    it("every layout choice already chosen, tapped again: nothing changes", () => {
      standIn(shape, code);
      const said: string[] = [];
      let tried = 0;
      for (const key of CHOICES) {
        const value = (store().layoutParams as unknown as Record<string, unknown>)[key];
        if (value === undefined) continue;
        tried += 1;
        const before = looked();
        store().setLayout({ [key]: value });
        const moved = changed(before, looked());
        if (moved.length) said.push(`${key}=${String(value)}: ${moved.join(" ")}`);
      }
      expect(tried).toBeGreaterThan(0);
      expect(said.join("; ")).toBe("");
    });

    it("every other opening's model already chosen, chosen again with its card open: nothing changes", () => {
      standIn(shape, code);
      const said: string[] = [];
      const openings = packages.SLOT_ORDER.filter((slot) => slot !== "slot-hood" && !room.OMITTED_SLOTS.includes(slot) && store().selection[slot]);
      for (const slot of openings) {
        store().selectSlot(slot);
        const before = looked();
        store().selectAppliance(slot, before.selection[slot]);
        const moved = changed(before, looked());
        if (moved.length) said.push(`${slot}=${before.selection[slot]}: ${moved.join(" ")}`);
      }
      expect(openings.length).toBeGreaterThan(3);
      expect(said.join("; ")).toBe("");
    });

    it("the hood already chosen, tapped again in its card: nothing changes", () => {
      standIn(shape, code);
      store().selectSlot("slot-hood");
      const before = looked();
      store().selectAppliance("slot-hood", before.selection["slot-hood"]);
      expect(changed(before, looked()).join(", ")).toBe("");
    });
  });

  it("after a package switch that left a toast with Undo, the package tapped again: the toast stays", () => {
    const said: string[] = [];
    let found = 0;
    for (const from of CODES)
      for (const to of CODES) {
        if (from === to) continue;
        standIn(shape, from);
        store().setPackageId(pkg(to));
        if (store().packageId !== pkg(to) || !store().toast?.undo) continue;
        found += 1;
        const before = looked();
        store().setPackageId(pkg(to));
        const moved = changed(before, looked());
        if (moved.length) said.push(`${from}->${to}: ${moved.join(" ")}`);
      }
    expect(found, "switches leaving a toast with Undo").toBeGreaterThan(0);
    expect(said.join("; ")).toBe("");
  });
});

describe("a real change still builds (so the tests above cannot pass by freezing the page)", () => {
  it("another package", () => {
    standIn("L", "A");
    const v = store().layoutVersion;
    store().setPackageId("package-d");
    expect(store().layoutVersion).toBe(v + 1);
  });
  it("another layout choice", () => {
    standIn("L", "A");
    const v = store().layoutVersion;
    store().setLayout({ cornerType: store().layoutParams.cornerType === "blind" ? "lazy-susan" : "blind" });
    expect(store().layoutVersion).toBe(v + 1);
  });
  it("another hood", () => {
    standIn("L", "A");
    const now = store().selection["slot-hood"];
    const other = candidatesFor("slot-hood", packages.PACKAGE).find((c) => c.fit.fits && c.appliance.id !== now)!;
    const v = store().layoutVersion;
    store().selectAppliance("slot-hood", other.appliance.id);
    expect(store().layoutVersion).toBe(v + 1);
  });
});
