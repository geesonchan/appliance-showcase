import { describe, expect, it } from "vitest";
import { APPLIANCES } from "./catalogue";
import { powerRows, shopBreakerFor } from "./shopPractice";
import { SLOT_BY_ID } from "./slots";
import { deriveUtilities } from "./utilities";
import { translate } from "../i18n";

/**
 * Item 12f: every machine's power line on the spec card and the quote, written
 * out (Leo, 2026-12-01: 「规格卡电源那一行写回路的数，不写机器自己的用电量。」).
 *
 * The table is the manual's figure for each machine, and beside it where that
 * figure comes from. Three were changed this round: PH36HWS 3A -> 15A (Leo,
 * 2026-12-01: 「PH36HWS 的电流改成 15A，出处是安装指南印刷第 7 页的 15A 回路。」) and the
 * two dishwashers 12A -> 15A (2026-12-02: 「两台洗碗机写 15A。」 with 「出处写安装说明那句
 * "15 or 20 amps"和页码」). The data has one `sourceUrl` per machine and no place
 * for a figure's own source, so the sources are written here.
 */
const TABLE: [model: string, voltage: number, amps: number, source: string][] = [
  ["HIS8055U", 240, 50, "unchanged; its spec sheet p. 1 says \"Circuit breaker 40 A\", its installation manual 9001805168_D printed p. 13 \"cord kits rated 208/240 volts, 50 amperes\" — registered, not changed (Leo, 2026-12-02: 「HIS8055U 这一轮不改，只登记。」)"],
  ["SHV78CM3N", 120, 15, "installation manual 9001831461_A printed p. 6 (and 9002059335_A file p. 9): \"a fuse or breaker rated 15 or 20 amps\" (Q3)"],
  ["SHX78CM5N", 120, 15, "the same manuals as SHV78CM3N (Q3)"],
  ["JVM3160RFSS", 120, 15, "unchanged, not checked this round (Leo, 2026-12-01, answer 8)"],
  ["MFGS4030RS", 120, 15, "not found: Maytag, no manual on Bosch's or Thermador's site"],
  ["CIT367YG", 240, 50, "CIT367YG_Installation p. 9, its table: 240/208V, 50A"],
  ["HMCB30WS", 120, 15, "hmcb36ws-install (HMCB30WS and HMCB36WS) pp. 4 and 10: a 15A branch circuit"],
  ["HMCB36WS", 120, 15, "hmcb36ws-install pp. 4 and 10: a 15A branch circuit"],
  ["HMIB42WS", 120, 15, "HMIB42WS_Installation p. 4 (\"120 VAC, 60 Hz 15 A\") and p. 10"],
  ["HMWB361WS", 120, 15, "unchanged, not checked this round"],
  ["MD24BS", 120, 15, "its spec sheet p. 1: \"Circuit Breaker 15 A\"; installation manual not found"],
  ["ME301YP", 240, 30, "unchanged, not checked this round"],
  ["MEM301WS", 240, 50, "mem301ws-spec p. 1: \"Circuit Breaker 50 A\""],
  ["PCG366W", 120, 15, "pcg366w-spec p. 1: \"Circuit Breaker (A) 15 A\""],
  ["PH36HWS", 120, 15, "ph36hws-install (8001213268_A) printed p. 7, file p. 11: \"The unit requires a 120V AC, 60Hz. 15A branch circuit\" (was 3A)"],
  ["PO302W", 240, 40, "unchanged, not checked this round"],
  ["PODS302B", 240, 40, "pods302b-spec p. 1: \"Circuit Breaker 40 A\""],
  ["PRG304WH", 120, 15, "its spec sheet p. 1: \"Circuit Breaker 15 A\"; not in the table of 8001265281_A printed p. 17 (Q5, noted)"],
  ["PRG366WH", 120, 15, "its spec sheet p. 1: \"Circuit Breaker 15 A\"; 8001265281_A printed p. 17: \"Pxx366Wx 120 VAC 15 Amps\""],
  ["T18IF900SP", 120, 15, "unchanged, not checked this round"],
  ["T18IW905SP", 120, 15, "unchanged, not checked this round"],
  ["T24IF905SP", 120, 15, "unchanged, not checked this round"],
  ["T24IR905SP", 120, 15, "unchanged, not checked this round"],
  ["T24IW905SP", 120, 15, "unchanged, not checked this round"],
  ["T30IR905SP", 120, 15, "unchanged, not checked this round"],
  ["T36BT120NS", 120, 15, "its spec sheet p. 2: \"110-120 V, 60 Hz, 15 Amp\""],
  ["T36FT820NS", 120, 15, "unchanged; its spec sheet p. 2 says \"110-127 V, 60 Hz, 10 Amp\" (Leo, 2026-12-02: 「T36FT820NS 不改，留 15A。」)"],
  ["T36IT100NP", 120, 15, "its spec sheet p. 2: \"110-120 V, 60 Hz, 15 Amp\""],
  ["TCM24PS", 120, 15, "TCM24PS_spec p. 1: \"120 V 15 A\""],
  ["VCIN36GWS", 120, 15, "vcin36gws-manual p. 8: \"120V AC, 60Hz. 15A branch circuit\""],
  ["VTI2FZ", 120, 15, "a blower: its current is not on the page"],
  ["VTN2FZ", 120, 15, "a blower: its current is not on the page"],
  ["VTR2FZ", 120, 15, "a blower: its current is not on the page"],
  ["AK7136BS-BF", 120, 15, "unchanged (Leo, 2026-12-01, answer 8)"],
  ["AK7300AS", 120, 15, "unchanged (Leo, 2026-12-01, answer 8)"],
  ["PRW24C01CG", 120, 15, "unchanged (Leo, 2026-12-01, answer 8)"],
  ["T18IW100SP", 120, 15, "unchanged; t18iw100sp-spec p. 2 says \"Min 10 Amp\" (Leo, 2026-12-01, answer 8)"],
  ["T18IW100SP-SS", 120, 15, "as T18IW100SP"],
  ["T24IF905SP-SS", 120, 15, "as T24IF905SP"],
  ["T30IR905SP-SS", 120, 15, "as T30IR905SP"],
  ["T18IF900SP-SS", 120, 15, "as T18IF900SP"],
  ["T24IW905SP-SS", 120, 15, "as T24IW905SP"],
  ["T18IW905SP-SS", 120, 15, "as T18IW905SP"],
  ["T24IR905SP-SS", 120, 15, "as T24IR905SP"],
];

/** The spec card's rows, written out: [label, value] in Chinese and in English. */
const CARD: Record<string, { zh: [string, string][]; en: [string, string][] }> = {
  "240/50": { zh: [["电源", "240V · 50A · 专线"]], en: [["Power", "240V · 50A · dedicated circuit"]] },
  "240/40": {
    zh: [
      ["电源（说明书）", "240V · 40A · 专线"],
      ["电源（店里做法）", "50A 断路器（240V 一般只有 30A、50A 两档）"],
    ],
    en: [
      ["Power (manual)", "240V · 40A · dedicated circuit"],
      ["Power (shop practice)", "50A breaker (240V circuits come in 30A and 50A)"],
    ],
  },
  "240/30": { zh: [["电源", "240V · 30A · 专线"]], en: [["Power", "240V · 30A · dedicated circuit"]] },
  "120/15": { zh: [["电源", "120V · 15A · 专线"]], en: [["Power", "120V · 15A · dedicated circuit"]] },
};

/** The quote's services, as its line starts: no "dedicated circuit", label and value joined. */
const QUOTE: Record<string, { zh: string[]; en: string[] }> = {
  "240/50": { zh: ["240V · 50A"], en: ["240V · 50A"] },
  "240/40": {
    zh: ["电源（说明书） 240V · 40A", "电源（店里做法） 50A 断路器（240V 一般只有 30A、50A 两档）"],
    en: ["Power (manual) 240V · 40A", "Power (shop practice) 50A breaker (240V circuits come in 30A and 50A)"],
  },
  "240/30": { zh: ["240V · 30A"], en: ["240V · 30A"] },
  "120/15": { zh: ["120V · 15A"], en: ["120V · 15A"] },
};

const card = (lang: "zh" | "en", power: { voltage: number; amps: number; dedicated: boolean }) =>
  powerRows((k, v) => translate(lang, k, v), power).map((row) => [row.label ?? translate(lang, "spec.power"), row.value]);
const quote = (lang: "zh" | "en", power: { voltage: number; amps: number }) =>
  powerRows((k, v) => translate(lang, k, v), { ...power, dedicated: false }).map((row) => (row.label ? `${row.label} ${row.value}` : row.value));

describe("the table is the catalogue", () => {
  it("one row per machine, none missing, none extra", () => {
    expect(TABLE.map(([model]) => model).sort()).toEqual(APPLIANCES.map((a) => a.model).sort());
    expect(TABLE.every(([, , , source]) => source.length > 0)).toBe(true);
  });

  it("44 machines: 3 at 240V 50A, 2 at 240V 40A, 1 at 240V 30A, 38 at 120V 15A", () => {
    const count = (v: number, a: number) => TABLE.filter(([, voltage, amps]) => voltage === v && amps === a).length;
    expect([TABLE.length, count(240, 50), count(240, 40), count(240, 30), count(120, 15)]).toEqual([44, 3, 2, 1, 38]);
  });
});

describe.each(TABLE)("%s, %iV %iA", (model, voltage, amps) => {
  const appliance = APPLIANCES.find((a) => a.model === model)!;
  const kind = `${voltage}/${amps}`;

  it("the manual's figure is the catalogue's", () => {
    expect([appliance.requires.voltage, appliance.requires.amps]).toEqual([voltage, amps]);
  });

  it("the spec card reads the manual's figure, not the opening's", () => {
    // Its own opening where the default room has one; the cooktop, the freezer and the coffee
    // opening are not in package A's room, so those ask the range's (15A): the figure must still be the machine's.
    const { power } = deriveUtilities(SLOT_BY_ID[appliance.slot] ?? SLOT_BY_ID["slot-range"], appliance);
    expect(power).toEqual({ voltage, amps, dedicated: true });
  });

  it("the spec card's power rows, in both languages", () => {
    expect(card("zh", { voltage, amps, dedicated: true })).toEqual(CARD[kind].zh);
    expect(card("en", { voltage, amps, dedicated: true })).toEqual(CARD[kind].en);
  });

  it("the quote's power, in both languages", () => {
    expect(quote("zh", { voltage, amps })).toEqual(QUOTE[kind].zh);
    expect(quote("en", { voltage, amps })).toEqual(QUOTE[kind].en);
  });

  it("the shop's row is there exactly where shopBreakerFor gives a breaker", () => {
    expect(CARD[kind].zh.length).toBe(shopBreakerFor(voltage, amps) === null ? 1 : 2);
  });
});
