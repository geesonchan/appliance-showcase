import { afterAll, describe, expect, it } from "vitest";
import { APPLIANCE_BY_ID } from "./catalogue";
import { resetRoom } from "./testRoom";
import { checklistFor } from "./useChecklist";
import { sayWith, translate } from "../i18n";
import { useAppStore } from "../store/useAppStore";
import type { Appliance, SlotId } from "../types";

/**
 * Item 12f on the install list: the oven's circuit in a line of its own,
 * headed 「回路和断路器：」, written in full (Leo, 2026-12-01: 「写法用丙。」,
 * 「丙新加的那一条，开头用"回路和断路器："，英文 Circuit and breaker:。」, 「清单因此多一条，可以。」,
 * 「店里做法那段话，清单写全，规格卡和配置单写短的。」, 「店里做法管所有 240V、电器要 40A 的地方，
 * D 的 L 型和 U 型也管。」); MEM301WS in D's 240V 40A opening (2026-12-02, Q1: 「扩容那句照出，
 * 后面带上店里做法。」); B's and E's towers (「B、E 烤箱塔换这两台时，清单不加电流那一条，只在
 * 规格卡和配置单上写。」).
 */

const OPENED = useAppStore.getState();
const store = () => useAppStore.getState();
afterAll(() => {
  resetRoom();
  useAppStore.setState(OPENED, true);
});

function open(pkg: string, shape: string, slot: SlotId, id: string) {
  resetRoom();
  useAppStore.setState(OPENED, true);
  store().setPackageId(pkg);
  if (shape !== "L") expect(store().setLayoutShape(shape as never).ok).toBe(true);
  if (store().selection[slot] !== id) store().selectAppliance(slot, id);
  expect(store().selection[slot]).toBe(id);
}

/** Every line on the list, in both languages. */
function lines() {
  const selection = Object.fromEntries(
    Object.entries(store().selection).map(([s, id]) => [s, APPLIANCE_BY_ID[id as string]]),
  ) as Record<SlotId, Appliance>;
  return checklistFor(selection, null).findings.map((f) => ({
    ruleId: f.ruleId,
    slot: f.slot,
    severity: f.severity,
    zh: sayWith((k, v) => translate("zh", k, v), f.messageKey ?? "", f.params),
    en: sayWith((k, v) => translate("en", k, v), f.messageKey ?? "", f.params),
  }));
}

const CIRCUIT = {
  ruleId: "oven-circuit",
  slot: "slot-oven",
  severity: "info",
  zh: "回路和断路器：说明书写 240V 40A 专用回路；店里做法：240V 一般只有 30A、50A 两档，电器要 40A，电工一般备 50A 断路器",
  en: "Circuit and breaker: its manual, 240V 40A dedicated circuit; shop practice: 240V circuits come in 30A and 50A, so for a 40A appliance the electrician usually fits a 50A breaker",
};

const UPRATE_SHOP = {
  ruleId: "amp-upgrade-shop",
  slot: "slot-oven",
  severity: "warning",
  zh: "现有回路需扩容至 50A（店里做法：240V 40A 的回路电工一般已备 50A 断路器，请电工确认）",
  en: "Existing circuit must be uprated to 50A (shop practice: a 240V 40A circuit usually already has a 50A breaker; have the electrician confirm)",
};

const POWER_IDS = ["steam-oven", "oven-circuit", "amp-upgrade", "amp-upgrade-40a-not-240v", "amp-upgrade-240v-40a-not-50a", "amp-upgrade-shop", "power-upgrade"];

describe("D's oven slot", () => {
  describe.each(["L", "U", "one-wall"])("D, %s", (shape) => {
    it.each([
      ["thermador-pods302b", /^蒸烤箱下门把手在 [0-9/-]+″$/, /^Steam oven lower door handle at [0-9/-]+″$/],
      ["thermador-po302w", /^烤箱下门把手在 [0-9/-]+″$/, /^Oven lower door handle at [0-9/-]+″$/],
    ])("%s: the handle line, then the circuit's own", (id, zhHandle, enHandle) => {
      open("package-d", shape, "slot-oven", id);
      const mine = lines().filter((l) => l.slot === "slot-oven" && POWER_IDS.includes(l.ruleId));
      expect(mine.map((l) => l.ruleId)).toEqual(["steam-oven", "oven-circuit"]);
      expect(mine[0].zh).toMatch(zhHandle);
      expect(mine[0].en).toMatch(enHandle);
      expect(mine[1]).toEqual(CIRCUIT);
      // The circuit line stands right after the handle's, in the oven's group.
      const all = lines();
      expect(all.indexOf(all.find((l) => l.ruleId === "oven-circuit")!)).toBe(all.findIndex((l) => l.ruleId === "steam-oven") + 1);
    });

    it("ME301YP (240V 30A): no handle line, no circuit line, nothing to uprate", () => {
      open("package-d", shape, "slot-oven", "thermador-me301yp");
      expect(lines().filter((l) => l.slot === "slot-oven" && POWER_IDS.includes(l.ruleId))).toEqual([]);
    });
  });

  it.each(["L", "U"])("D, %s, MEM301WS in the 240V 40A opening: the uprate line with the shop's half (Q1)", (shape) => {
    open("package-d", shape, "slot-oven", "thermador-mem301ws");
    expect(lines().filter((l) => l.slot === "slot-oven" && POWER_IDS.includes(l.ruleId))).toEqual([UPRATE_SHOP]);
  });

  it("D, one-wall, MEM301WS: its 50A opening, nothing to uprate", () => {
    open("package-d", "one-wall", "slot-oven", "thermador-mem301ws");
    expect(lines().filter((l) => l.slot === "slot-oven" && POWER_IDS.includes(l.ruleId))).toEqual([]);
  });
});

describe("B's and E's towers: no circuit line on the list", () => {
  describe.each([
    ["package-b", "L"],
    ["package-b", "U"],
    ["package-b", "one-wall"],
    ["package-e", "L"],
    ["package-e", "U"],
    ["package-e", "one-wall"],
  ])("%s, %s", (pkg, shape) => {
    it.each(["thermador-pods302b", "thermador-po302w"])("%s", (id) => {
      open(pkg, shape, "slot-microwave", id);
      const all = lines();
      expect(all.filter((l) => l.ruleId === "oven-circuit")).toEqual([]);
      expect(all.filter((l) => /回路和断路器|Circuit and breaker|店里做法|shop practice/.test(l.zh + l.en))).toEqual([]);
    });
  });
});

describe("nowhere else", () => {
  it.each(["package-a", "package-b", "package-c", "package-d", "package-e"].flatMap((pkg) => ["L", "U", "one-wall"].map((shape) => [pkg, shape])))(
    "%s, %s by default: the circuit line only in D's L and U",
    (pkg, shape) => {
      resetRoom();
      useAppStore.setState(OPENED, true);
      store().setPackageId(pkg);
      const took = shape === "L" || store().setLayoutShape(shape as never).ok;
      const found = lines().filter((l) => /回路和断路器|Circuit and breaker|店里做法|shop practice/.test(l.zh + l.en));
      // D on one wall opens on MEM301WS, wired for it (50A): no circuit line by default.
      if (pkg === "package-d" && took && shape !== "one-wall") expect(found).toEqual([CIRCUIT]);
      else expect(found).toEqual([]);
    },
  );
});
