import { describe, expect, it } from "vitest";
import packagesFile from "../../data/packages.json";
import slotsFile from "../../data/slots.json";
import { APPLIANCES } from "./catalogue";
import { RULES, evaluateSlot, packageContext } from "./rules";
import { shopBreakerFor } from "./shopPractice";
import { SLOTS } from "./slots";
import { translate } from "../i18n";
import type { Slot } from "../types";

/**
 * Item 12f: the shop's practice for a 240V circuit, in one place.
 *
 * Leo, 2026-11-18: 「一般的电流的插座240V标准，都是30A和50A，所以，即使电器是40A，但电工那里都会一般准备50A breaker」.
 * 2026-12-01: 「店里做法管所有 240V、电器要 40A 的地方，D 的 L 型和 U 型也管。」
 * 2026-12-02: 「shopBreakerFor 的条件写成：240V、大于 30A、小于 50A → 50；别的都是 null。50A 以上的不许算成 50。测试里加 240/60 → null」.
 */
describe("shopBreakerFor", () => {
  it.each([
    [240, 40, 50],
    [240, 45, 50],
    [240, 31, 50],
    [240, 49, 50],
    [240, 30, null],
    [240, 50, null],
    [240, 60, null],
    [240, 20, null],
    [120, 15, null],
    [120, 20, null],
    [120, 40, null],
    [208, 40, null],
  ] as const)("%iV %iA -> %s", (voltage, amps, breaker) => {
    expect(shopBreakerFor(voltage, amps)).toBe(breaker);
  });
});

/** Every power figure an opening is written with: slots.json and the packages' own. */
function openingPowers(): { where: string; voltage: number; amps: number }[] {
  const found: { where: string; voltage: number; amps: number }[] = [];
  const walk = (node: unknown, where: string) => {
    if (Array.isArray(node)) return node.forEach((item, i) => walk(item, `${where}[${i}]`));
    if (!node || typeof node !== "object") return;
    const record = node as Record<string, unknown>;
    if (typeof record.voltage === "number" && typeof record.amps === "number")
      found.push({ where, voltage: record.voltage, amps: record.amps });
    for (const [key, value] of Object.entries(record)) walk(value, `${where}.${key}`);
  };
  walk(slotsFile, "slots.json");
  walk(packagesFile, "packages.json");
  return found;
}

describe("Q1: the uprate line carries the shop's practice only for a 50A machine in a 240V 40A opening", () => {
  // Leo, 2026-12-02: 「只在开口是 240V 40A 时带括号里那半句；别的扩容情况照旧。」 and, the same day:
  // 「amp-upgrade-shop 加一个条件：换进来的机器正好要 50A。只有 240V 40A 的开口换进 50A 的机器时，才出带括号的那句。」
  // 「amp-upgrade 的排除条件和它正好互补：只排除"240V、40A 的开口、机器要 50A"这一种，别的照旧出原来那句。」
  // 「加测试：任何一种"机器要的安培比开口大"的组合，两句里正好出一句，不多不少；240V 40A 的开口换进要 60A 的机器，
  // 出原来那句，不带括号。」
  // The engine's conditions all have to hold, so the plain line is three rules with one message
  // (amp-upgrade and its two pieces); together they are the shop rule's exact complement.
  it("every 40A opening in the data is 240V", () => {
    const powers = openingPowers();
    expect(powers.length).toBe(21);
    expect(powers.filter((p) => p.amps === 40 && p.voltage !== 240)).toEqual([]);
    expect(powers.filter((p) => p.amps === 40).length).toBe(2);
  });

  it("the shop's half of the line is the breaker shopBreakerFor gives a 240V 40A circuit", () => {
    expect(shopBreakerFor(240, 40)).toBe(50);
  });

  const rule = (id: string) => RULES.find((r) => r.id === id)!;
  const PLAIN_IDS = ["amp-upgrade", "amp-upgrade-40a-not-240v", "amp-upgrade-240v-40a-not-50a"];
  it("amp-upgrade-shop asks for amp-upgrade's two conditions, a 240V 40A opening and a 50A machine", () => {
    const base = rule("amp-upgrade").when.slice(0, 2);
    expect(rule("amp-upgrade-shop").when).toEqual([
      ...base,
      { fact: "slot.utilities.power.voltage", op: "eq", value: 240 },
      { fact: "slot.utilities.power.amps", op: "eq", value: 40 },
      { fact: "appliance.requires.amps", op: "eq", value: 50 },
    ]);
    // The plain line, in three pieces: not 40A; 40A but not 240V; 240V 40A but not a 50A machine.
    expect(rule("amp-upgrade").when).toEqual([...base, { fact: "slot.utilities.power.amps", op: "ne", value: 40 }]);
    expect(rule("amp-upgrade-40a-not-240v").when).toEqual([...base, { fact: "slot.utilities.power.amps", op: "eq", value: 40 }, { fact: "slot.utilities.power.voltage", op: "ne", value: 240 }]);
    expect(rule("amp-upgrade-240v-40a-not-50a").when).toEqual([
      ...base,
      { fact: "slot.utilities.power.amps", op: "eq", value: 40 },
      { fact: "slot.utilities.power.voltage", op: "eq", value: 240 },
      { fact: "appliance.requires.amps", op: "ne", value: 50 },
    ]);
    for (const id of [...PLAIN_IDS, "amp-upgrade-shop"]) {
      expect(rule(id).severity).toBe(rule("amp-upgrade").severity);
      expect(rule(id).params).toEqual(rule("amp-upgrade").params);
      expect(rule(id).scope).toBe("slot");
    }
    for (const id of PLAIN_IDS) expect(rule(id).messageKey).toBe("rule.ampUpgrade");
    expect(rule("amp-upgrade-shop").messageKey).toBe("rule.ampUpgradeShop");
    // In the file's order, where amp-upgrade was: the checklist lists findings in rule order.
    const at = RULES.findIndex((r) => r.id === "amp-upgrade");
    expect(RULES.slice(at, at + 4).map((r) => r.id)).toEqual([...PLAIN_IDS, "amp-upgrade-shop"]);
  });

  // Any machine with more amps than its opening, at the same voltage: exactly one of the two lines.
  // Machines are the catalogue's own with their power written over, in every opening there is.
  const lines = (found: ReturnType<typeof evaluateSlot>) => found.filter((f) => f.messageKey === "rule.ampUpgrade" || f.messageKey === "rule.ampUpgradeShop");
  // The two voltages the data's types allow (120 | 240).
  const VOLTS = [120, 240] as const;
  const OPENING_AMPS = [15, 20, 30, 40, 50, 60];
  const MACHINE_AMPS = [12, 15, 20, 30, 40, 45, 50, 60];
  it.each(VOLTS)("every opening and machine at %iV: one line where the machine needs more, none where it does not", (volts) => {
    const context = packageContext(undefined, null, undefined, undefined);
    let checked = 0, shop = 0;
    for (const base of SLOTS) {
      const sample = APPLIANCES.find((a) => a.slot === base.id) ?? APPLIANCES[0];
      for (const openingAmps of OPENING_AMPS) {
        const slot: Slot = { ...base, utilities: { ...base.utilities, power: { voltage: volts, amps: openingAmps, dedicated: true } } };
        for (const machineAmps of MACHINE_AMPS) {
          for (const machineVolts of VOLTS) {
            const appliance = { ...sample, requires: { ...sample.requires, voltage: machineVolts, amps: machineAmps } };
            const found = lines(evaluateSlot(slot, appliance, context));
            const outgrows = machineVolts === volts && machineAmps > openingAmps;
            // A different voltage is the new-circuit line's (power-upgrade), as before: neither of these.
            expect(found.length, `${base.id} ${volts}V ${openingAmps}A, machine ${machineVolts}V ${machineAmps}A`).toBe(outgrows ? 1 : 0);
            if (!outgrows) continue;
            checked++;
            const isShop = volts === 240 && openingAmps === 40 && machineAmps === 50;
            expect(found[0].messageKey).toBe(isShop ? "rule.ampUpgradeShop" : "rule.ampUpgrade");
            const zh = translate("zh", found[0].messageKey, found[0].params);
            if (isShop) {
              shop++;
              expect(zh).toBe("现有回路需扩容至 50A（店里做法：240V 40A 的回路电工一般已备 50A 断路器，请电工确认）");
            } else expect(zh).toBe(`现有回路需扩容至 ${machineAmps}A`);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect(shop).toBe(volts === 240 ? SLOTS.length : 0);
  });

  it("a 60A machine in a 240V 40A opening: the plain line, without the brackets", () => {
    const context = packageContext(undefined, null, undefined, undefined);
    // The default room (A's L) has no oven opening; the rules read only the opening's power, so the range's, at 240V 40A.
    const base = SLOTS.find((s) => s.id === "slot-range")!;
    const slot: Slot = { ...base, utilities: { ...base.utilities, power: { voltage: 240, amps: 40, dedicated: true } } };
    const sample = APPLIANCES.find((a) => a.model === "MEM301WS")!;
    const found = lines(evaluateSlot(slot, { ...sample, requires: { ...sample.requires, voltage: 240, amps: 60 } }, context));
    expect(found.map((f) => [f.ruleId, f.messageKey])).toEqual([["amp-upgrade-240v-40a-not-50a", "rule.ampUpgrade"]]);
    expect(translate("zh", found[0].messageKey, found[0].params)).toBe("现有回路需扩容至 60A");
    expect(translate("en", found[0].messageKey, found[0].params)).toBe("Existing circuit must be uprated to 60A");
  });

  // Every machine in every opening the room has, and each opening's power as
  // 240V 40A and as it is: the old rule's condition decides whether one of the
  // two fires, the opening's power which.
  const context = packageContext(undefined, null, undefined, undefined);
  const powers: Slot["utilities"]["power"][] = [
    { voltage: 240, amps: 40, dedicated: true },
    { voltage: 240, amps: 30, dedicated: true },
    { voltage: 240, amps: 50, dedicated: true },
    { voltage: 120, amps: 15, dedicated: true },
    { voltage: 120, amps: 20, dedicated: true },
  ];
  it.each(powers.map((p) => [`${p.voltage}V ${p.amps}A`, p] as const))("an opening of %s", (_, power) => {
    let fired = 0;
    for (const base of SLOTS) {
      const slot: Slot = { ...base, utilities: { ...base.utilities, power } };
      for (const appliance of APPLIANCES) {
        const found = evaluateSlot(slot, appliance, context);
        const ids = found.map((f) => f.ruleId);
        // The plain line never carries the shop's half; the shop's line always does.
        for (const f of found.filter((f) => PLAIN_IDS.includes(f.ruleId))) expect(translate("zh", f.messageKey, f.params)).not.toMatch(/店里做法/);
        for (const f of found.filter((f) => f.ruleId === "amp-upgrade-shop")) expect(translate("zh", f.messageKey, f.params)).toMatch(/（店里做法：240V 40A 的回路电工一般已备 50A 断路器，请电工确认）$/);
        const old = appliance.requires.voltage === power.voltage && (appliance.requires.amps ?? 0) > power.amps;
        const shop = power.voltage === 240 && power.amps === 40 && appliance.requires.amps === 50;
        expect(ids.filter((id) => PLAIN_IDS.includes(id)).length).toBe(old && !shop ? 1 : 0);
        expect(ids.includes("amp-upgrade-shop")).toBe(old && shop);
        if (old) fired++;
      }
    }
    // The 40A opening is the one with machines that outgrow it (MEM301WS, HIS8055U, CIT367YG at 50A).
    if (power.amps === 40) expect(fired).toBeGreaterThan(0);
  });
});
