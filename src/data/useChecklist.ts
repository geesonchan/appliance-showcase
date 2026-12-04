import { inchFigure } from "./inchText";
import { useMemo } from "react";
import { SLOT_ORDER } from "./catalogue";
import { SLOT_BY_ID } from "./slots";
import { PACKAGE_SLOTS } from "./packages";
import { evaluateSlot, packageContext, type Finding } from "./rules";
import { resolveRoughIn, roughInFor, roughInWords } from "./roughIn";
import { useSelection, useSelectedBlower } from "../store/useSelection";
import { useAppStore, type CounterFinish } from "../store/useAppStore";
import { applianceBox } from "./applianceBox";
import {
  COLUMN_DOOR_PANELS,
  COMBO_OVEN,
  STEAM_OVEN,
  comboHandleAt,
  isColumn,
  isCombo,
  isDouble,
  isSteamOven,
} from "./columnModel";
import { CABINETS, underOvenFront } from "./cabinets";
import { isOvenTower } from "./ovenTower";
import { OVEN_SILL_RANGE_IN, STEAM_SILL_LIMITS, towerHeldBy, towerKindOf, towerSillFor } from "./towerOven";
import { chimneyOf, chimneyParts, isChimney } from "./hood";
import { ISLAND, LAYOUT_LIMITS, LAYOUT_PARAMS, OMITTED_FOR_WALL, OMITTED_SLOTS, ROOM, RUNS } from "./room";
import { COFFEE_HEIGHT } from "./layoutTemplate";
import type { LayoutShape } from "./layoutShape";
import { formatDimension } from "./dimensions";
import { OVEN_GRILLE, towerVents, ventsAtRear, type TowerVent } from "./towerVent";
import { overhangSupportZone } from "./overhang";
import { cabinetUnderCooking, isRangetop } from "./cookingSurface";
import { RANGETOP_PROPORTIONS } from "./rangeModel";
import type { Appliance, SlotId } from "../types";
import { shopBreakerFor } from "./shopPractice";

export interface Checklist {
  findings: Finding[];
  blockers: number;
  warnings: number;
}

/**
 * Every rule that fires against the package as currently specified.
 *
 * This is also the shape the quote sheet serialises: each finding carries the
 * rule that produced it and the slot it is about, so a line on the quote can be
 * traced back to why it is there.
 */
export function useChecklist(): Checklist {
  const selection = useSelection();
  const blower = useSelectedBlower();
  // What the top is made of changes what the overhang line may say. Round 69.
  const counter = useAppStore((s) => s.finishes.counter);
  return useMemo(() => checklistFor(selection, blower, counter), [selection, blower, counter]);
}

/**
 * The checklist for a selection, with no React in it.
 *
 * Pulled out in round 55 so the rule that every finding names a slot **this
 * package actually has** can be held to by a test rather than by a crash: the
 * panel groups its lines by slot and looks each one up, so a line filed under a
 * machine the room does not contain took the whole right-hand column down.
 */
export function checklistFor(
  selection: Record<SlotId, Appliance>,
  blower: Appliance | null,
  counter: CounterFinish = "quartz-white",
): Checklist {
  {
    const context = packageContext(
      selection["slot-hood"],
      blower,
      selection["slot-range"],
      // The island's cooktop: the cooking surface where a package has no range.
      selection["slot-cooktop"],
    );
    let findings = [
      ...SLOT_ORDER.flatMap((slotId) =>
        evaluateSlot(SLOT_BY_ID[slotId], selection[slotId], context),
      ),
      // One line per connection the model's own drawing calls for. These are
      // not rules — nothing decides whether they fire — they are the numbers
      // an installer repeats back.
      ...SLOT_ORDER.flatMap((slotId) =>
        resolveRoughIn(slotId, selection[slotId]).flatMap((resolved, i) => [
          {
            ruleId: `rough-in:${slotId}:${resolved.point.type}:${i}`,
            severity: "info" as const,
            messageKey: "rule.roughIn",
            slot: slotId,
            // Keys and figures; each page says them in its own language.
            params: roughInWords(resolved),
          },
          // Where no side of the machine had a cabinet, the list says so, and
          // says what has to hold for the way out to be allowed (round 71).
          ...resolved.noCabinetNotes.map((key, note) => ({
            ruleId: `rough-in:${slotId}:${resolved.point.type}:${i}:no-cabinet:${note}`,
            severity: "warning" as const,
            messageKey: key,
            slot: slotId,
            params: roughInWords(resolved),
          })),
        ]),
      ),
      // Package-wide findings are attributed to the hood, which is what they
      // are actually about.
      ...evaluateSlot(SLOT_BY_ID["slot-hood"], selection["slot-hood"], context, "package"),
      // Parts the room needs that no rule decides: a chimney that will not
      // reach this ceiling on its own takes an extension, and the number is
      // the room's rather than the model's.
      ...installParts(selection, counter),
    ].filter(
      // Nothing for a machine the room was built without: its socket and its
      // bracket are not roughed in for a machine that is not there. Until round
      // 97 a no-island room listed the omitted drawer's two (seen on the live
      // site, package D). The line saying it was left out stays.
      (finding) => !OMITTED_SLOTS.includes(finding.slot) || finding.ruleId === "no-island-omitted",
    );
    // A slot's door panels are said once, in the cabinet maker's line (Leo,
    // 2026-10-29, 5): where it is, the older panel-ready line is not.
    const panelsSaid = new Set(
      findings.filter((finding) => finding.ruleId.startsWith("panels-by-cabinet-maker:")).map((finding) => finding.slot),
    );
    findings = findings.filter(
      (finding) => finding.ruleId !== "panel-ready-cabinetry" || !panelsSaid.has(finding.slot),
    );
    return {
      findings,
      blockers: findings.filter((f) => f.severity === "blocker").length,
      warnings: findings.filter((f) => f.severity === "warning").length,
    };
  }
}

/**
 * Accessories this room needs, as against this package.
 *
 * A chimney hood's duct cover covers a range of ceiling heights and no more.
 * A taller room needs the manufacturer's extension, and the install list is
 * where that belongs: it is not a rule anybody can fail, it is a part somebody
 * has to order.
 */
function installParts(selection: Record<SlotId, Appliance>, counter: CounterFinish): Finding[] {
  return [
    ...noIslandFallback(),
    ...fridgeDoorClearance(),
    ...chimneyExtension(selection),
    ...columnJoints(),
    ...columnDoorPanel(selection),
    ...panelsByCabinetMaker(selection),
    ...ovenDoorSwing(selection),
    ...microwaveReach(selection),
    ...towerLanding(),
    ...steamOven(selection),
    ...towerVent(selection),
    ...cabinetUnderCookingLine(selection),
    ...coffeeCabinet(selection),
    ...overhangSupport(counter),
    ...islandHoodCoverKit(selection),
  ];
}

/**
 * A seating overhang the stone will not carry on its own. D20, round 68.
 *
 * In the finished room it looks like any breakfast bar, which is the problem:
 * the support is concealed steel plate under the top, so the picture says
 * nothing, and this line is what stops the quote saying nothing too.
 *
 * Filed under a machine that stands in the island — the cooktop, in package
 * E — because a line has to name a slot the room has (round 55). Not the hood:
 * it hangs over the island, it is not in it. An island with no machine in it
 * files it under the cooking surface, which every package has.
 *
 * Round 69, Leo: the words follow the top. Quartz and marble are stone, and
 * the line quotes stone's 10"-12" and the concealed plate. An oak top gets the
 * judgement and nothing more — 15" wants carrying — because nothing here says
 * what wood carries, and a customer who picked oak should not read "stone".
 */
/**
 * CHXTHMIB, the telescopic duct cover for HMIB42WS, as a line to confirm. D20.
 *
 * Decided in round 37 and not built until round 69. The drawing puts a 72"
 * underside under this ceiling inside the standard covers' 30"-45-1/16"; the
 * guide's text says the standard covers fill an 8' ceiling and CHXTHMIB
 * reaches 9'-12', and the ceiling here is half an inch over 9'. The two do not
 * agree, so the kit goes on the quote marked to confirm with Thermador. The
 * importer skips anything named a kit (D4), so this line is a rule's.
 */
function islandHoodCoverKit(selection: Record<SlotId, Appliance>): Finding[] {
  const hood = selection["slot-hood"];
  if (SLOT_BY_ID["slot-hood"]?.mount !== "island" || hood?.model !== "HMIB42WS") return [];
  // The guide's own figures, pages 12 and 18: the supplied covers for an 8'
  // ceiling, CHXTHMIB for 9'-12'. Only past 8' is there anything to ask.
  if (ROOM.wallHeight <= 8 + 1e-9) return [];
  return [
    {
      ruleId: "island-hood-cover-kit",
      severity: "warning",
      messageKey: "rule.islandHoodCoverKit",
      slot: "slot-hood",
      params: { ceiling: formatDimension(ROOM.wallHeight * 12) },
    },
  ];
}

/**
 * What stands under a cooking surface set into the stone, said once: on the
 * install list and, being a finding of that machine's, under it on the quote.
 *
 * Leo, 2026-11-08: a pair of swing doors, opening left and right; under a
 * rangetop starting below its control panel, the top 7-5/8" of the cabinet's
 * front; 「配置单、预留清单上写柜子说明的地方照这个写」. Neither page had a line
 * about the cabinet, so this is that line. The same rule the run orders by.
 */
function cabinetUnderCookingLine(selection: Record<SlotId, Appliance>): Finding[] {
  return (["slot-range", "slot-cooktop"] as const).flatMap((slotId): Finding[] => {
    const machine = selection[slotId];
    if (!machine || OMITTED_SLOTS.includes(slotId)) return [];
    const cabinet = cabinetUnderCooking(SLOT_BY_ID[slotId].cutout.w, machine);
    if (!cabinet) return [];
    return [
      {
        ruleId: "cabinet-under-cooking",
        severity: "info",
        messageKey: isRangetop(machine) ? "rule.cabinetUnderRangetop" : "rule.cabinetUnderCooktop",
        slot: slotId,
        params: { code: cabinet.code, panel: formatDimension(RANGETOP_PROPORTIONS.fasciaIn) },
      },
    ];
  });
}

function overhangSupport(counter: CounterFinish): Finding[] {
  const zone = overhangSupportZone(ISLAND);
  if (!zone) return [];
  const inIsland = SLOT_ORDER.find(
    (slot) => slot !== "slot-hood" && SLOT_BY_ID[slot].mount === "island" && !OMITTED_SLOTS.includes(slot),
  );
  const slot = inIsland ?? SLOT_ORDER.find((s) => s === "slot-cooktop" || s === "slot-range")!;
  return [
    {
      ruleId: "overhang-support",
      severity: "warning",
      messageKey: counter === "wood-oak" ? "rule.overhangSupportWood" : "rule.overhangSupport",
      slot,
      params: { overhang: formatDimension(zone.overhangIn) },
    },
  ];
}

/**
 * The vent in the top of each hung oven's opening, at the back. It is a hole
 * the cabinetmaker cuts, so its size goes on the list; see `towerVent.ts`.
 */
function towerVent(selection: Record<SlotId, Appliance>): Finding[] {
  return towerVents(selection).flatMap((vent): Finding[] => {
    const machine = selection[vent.slot];
    return machine?.category === "coffee" ? coffeeVent(vent, machine) : ovenVent(vent, machine);
  });
}

/**
 * The same three lines for the coffee machine, in its own words: its manual
 * asks for the air at its back (TCM24PS p. 11), and a line that talked about
 * "the oven" and "the steam oven" over a coffee machine would be read as a
 * mistake by the one person who needs to believe it. Round 73.
 */
function coffeeVent(vent: TowerVent, machine: Appliance): Finding[] {
  const breathes = ventsAtRear(machine);
  return [
    {
      ruleId: `tower-vent:${vent.slot}`,
      severity: "info" as const,
      messageKey: "rule.coffeeTopVent",
      slot: vent.slot,
      params: { size: `${formatDimension(vent.widthIn)} × ${formatDimension(vent.depthIn)}` },
    },
    ...(breathes
      ? [
          {
            ruleId: `tower-bridge:${vent.slot}`,
            severity: "info" as const,
            messageKey: "rule.coffeeRearVent",
            slot: vent.slot,
            params: { gap: formatDimension(vent.bridgeStandOffIn) },
          },
          {
            ruleId: `oven-grille:${vent.slot}`,
            severity: "info" as const,
            messageKey: "rule.coffeeGrille",
            slot: vent.slot,
            params: {
              size: `${formatDimension(OVEN_GRILLE.heightIn)} × ${formatDimension(OVEN_GRILLE.widthIn)}`,
            },
          },
        ]
      : []),
  ];
}

function ovenVent(vent: TowerVent, machine: Appliance | undefined): Finding[] {
  return [
    // Where that air leaves, for a machine that breathes at its back — D's
    // steam oven, on Leo's site practice. Round 38; data since round 73.
    ...(ventsAtRear(machine)
      ? [
          {
            ruleId: `oven-grille:${vent.slot}`,
            severity: "info" as const,
            messageKey: "rule.ovenGrille",
            slot: vent.slot,
            params: {
              size: `${formatDimension(OVEN_GRILLE.heightIn)} × ${formatDimension(OVEN_GRILLE.widthIn)}`,
            },
          },
        ]
      : []),
    {
      ruleId: `tower-vent:${vent.slot}`,
      severity: "info" as const,
      messageKey: "rule.towerVent",
      slot: vent.slot,
      params: { size: `${formatDimension(vent.widthIn)} × ${formatDimension(vent.depthIn)}` },
    },
    // And the way to it: the boxes over such a machine have no backs and stand
    // off the wall. Anything else keeps a solid back against it. Round 39.
    ...(ventsAtRear(machine)
      ? [
          {
            ruleId: `tower-bridge:${vent.slot}`,
            severity: "info" as const,
            messageKey: "rule.towerBridge",
            slot: vent.slot,
            params: { gap: formatDimension(vent.bridgeStandOffIn) },
          },
        ]
      : []),
  ];
}

/**
 * Where the steam oven hangs, and what that puts the handle at.
 *
 * It has no microwave to reach for, so what is worth saying is where the
 * opening starts — on the toe kick and one drawer — where that puts the lower
 * door's handle, and the circuit it needs, which is the one thing about it an
 * electrician has to be told.
 */
function steamOven(selection: Record<SlotId, Appliance>): Finding[] {
  // The package's oven tower, wherever it stands: D's oven slot, B's and E's
  // combination oven's (12d; Leo, 2026-11-17: 「12d：B、E、一字型的 D（都照搬 D 的规矩）」).
  const spec = Object.values(PACKAGE_SLOTS).find((candidate) => candidate && isOvenTower(candidate));
  const slotId = spec?.slotId;
  const oven = slotId ? selection[slotId] : undefined;
  const slot = slotId ? SLOT_BY_ID[slotId] : undefined;
  if (!slotId || !oven || !slot) return [];
  const sillIn = round8(slot.position[1] * 12);
  // 「蒸烤箱」 only for a steam oven (Leo, 2026-11-16, 12b, D-1): PO302W is a
  // double oven with no steam, and was called one here.
  const steam = isSteamOven(oven);

  // The opening's height for any oven, its sheet's range and what is under it —
  // read off the boxes the room built — then, where the oven has a lower door,
  // its handle and the circuit, the opening no longer said twice (Leo, D-2:
  // 「同一个数不写两遍」). D's L and U since 12b; B's, E's and D's on one wall since
  // 12d, in the words 12b's were reviewed in (Leo: 「句子用 12b 已经审过的那几句」).
  const lines: Finding[] = [];
  const sheet = OVEN_SILL_RANGE_IN[oven.model];
  const under = CABINETS.filter((box) => underOvenFront(box) !== null && box.slot === slotId);
  if (sheet && under.length > 0) {
    const boxIn = round8(under[0].size[1] * 12);
    const kind = under.length > 1 ? "drawers" : underOvenFront(under[0]) === "panel" ? "panel" : "drawer";
    lines.push({
      ruleId: "oven-sill",
      severity: "info",
      messageKey: `rule.ovenSill.${kind}`,
      slot: slotId,
      params: { sillIn: inchesOf(sillIn), lowIn: inchesOf(sheet.min), highIn: inchesOf(sheet.max), boxIn: inchesOf(boxIn) },
    });
  }
  // Held at the oven's own end, as B's microwave reach says it (Leo, C): an oven on
  // the opening's height (12e, every tower); one on its microwave handle says its own
  // (`microwaveReach`).
  const kind = towerKindOf(PACKAGE_SLOTS[slotId]);
  const tower = kind ? towerSillFor(kind, LAYOUT_PARAMS, oven) : null;
  const asked = tower?.askedIn ?? LAYOUT_PARAMS.steamSillIn;
  // Held by the slider's top rather than the sheet (ME301YP past 18"): its own words, the
  // top read from the slider (Leo, 2026-11-19; `towerHeldBy`).
  const heldBy = tower?.hang === "height" && tower.held ? towerHeldBy(oven, asked) : null;
  if (heldBy === "slider") {
    lines.push({
      ruleId: "oven-sill-held",
      severity: "warning",
      messageKey: "rule.ovenSillHeldBySlider",
      slot: slotId,
      params: { sillIn: inchesOf(sillIn), askedIn: inchesOf(asked), maxIn: inchesOf(STEAM_SILL_LIMITS.max) },
    });
  }
  if (heldBy === "sheet" && sheet) {
    lines.push({
      ruleId: "oven-sill-held",
      severity: "warning",
      messageKey: "rule.ovenSillHeld",
      slot: slotId,
      params: {
        sillIn: inchesOf(sillIn),
        askedIn: inchesOf(asked),
        model: oven.model,
        lowIn: inchesOf(sheet.min),
        highIn: inchesOf(sheet.max),
      },
    });
  }
  // The lower door's handle, where the list said it before: D's oven slot, in
  // the L, the U and on one wall.
  // The circuit is no longer on it (12f, 丙): a line of its own after it, headed
  // 「回路和断路器：」, the manual's figure (the oven's own) and the shop's breaker
  // (Leo, 2026-12-01: 「写法用丙。」「丙新加的那一条，开头用"回路和断路器："」). Only
  // where the shop's practice says something: an oven whose manual already says
  // 30A or 50A gets no circuit line (2026-12-02: 「rule.ovenCircuit.manual 不要。」).
  if (slotId === "slot-oven" && isDouble(oven)) {
    lines.push({
      ruleId: "steam-oven",
      severity: "info",
      messageKey: steam ? "rule.steamOven.handle" : "rule.doubleOven.handle",
      slot: slotId,
      params: { handleIn: round8(sillIn + STEAM_OVEN.lowerHandleIn) },
    });
    const manualAmps = oven.requires.amps;
    const breaker = manualAmps === null ? null : shopBreakerFor(oven.requires.voltage, manualAmps);
    if (manualAmps !== null && breaker !== null) {
      lines.push({
        ruleId: "oven-circuit",
        severity: "info",
        messageKey: "rule.ovenCircuit.shop",
        slot: slotId,
        params: { amps: manualAmps, breaker },
      });
    }
  }
  return lines;
}

/** As fractions, the way a tape reads; the message supplies the inch mark. */
const inchesOf = (value: number) => inchFigure(value);

/**
 * The coffee cabinet, and the dishwasher standing in the bottom of it.
 *
 * Two lines. The machine's height and services. And D11 rule 14, said out
 * loud: the dishwasher under it is not beside the sink, so it cannot take its
 * water and drain from the sink base the way the other one does — its own
 * circuit, hot water and drain go to this cabinet, and somebody pricing the
 * plumbing has to know that before they see it.
 */
function coffeeCabinet(selection: Record<SlotId, Appliance>): Finding[] {
  const coffee = selection["slot-coffee"];
  const slot = SLOT_BY_ID["slot-coffee"];
  if (!coffee || !slot) return [];
  const sillIn = slot.position[1] * 12;
  // As fractions, the way a tape reads: the manual's 37-7/16" is not 37-1/2"
  // (round8) and not 37.4375 (round 75). The message supplies the inch mark.
  const inches = (value: number) => inchFigure(value);
  const lines: Finding[] = [
    {
      ruleId: "coffee-machine",
      severity: "info",
      messageKey: "rule.coffeeMachine",
      slot: "slot-coffee",
      params: {
        sillIn: inches(sillIn),
        headIn: inches(sillIn + slot.cutout.h),
        amps: slot.utilities.power?.amps ?? coffee.requires.amps ?? 15,
      },
    },
  ];
  // Higher than the manual advises: a reminder, not a refusal (round 75,
  // Leo). TCM24PS p. 11 says "approx." and "should", and gives its reason.
  if (sillIn > COFFEE_HEIGHT.manualIn + COFFEE_HEIGHT.adviseMarginIn + 1e-6) {
    lines.push({
      ruleId: "coffee-high",
      severity: "warning",
      messageKey: "rule.coffeeHigh",
      slot: "slot-coffee",
      params: {},
    });
  }
  if (selection["slot-dishwasher-2"]) {
    lines.push({
      ruleId: "d11-14",
      severity: "info",
      messageKey: "rule.coffeeDishwasher",
      slot: "slot-dishwasher-2",
      params: {},
    });
  }
  if (selection["slot-wine-2"]) {
    lines.push({
      ruleId: "coffee-wine",
      severity: "info",
      messageKey: "rule.coffeeWine",
      slot: "slot-wine-2",
      params: {},
    });
  }
  // Whatever stands under the coffee machine, the gap up to it is a fixed
  // panel, never a drawer: TCM24PS p. 9 (D11 rule 14, round 73).
  const lower = RUNS.flatMap((run) => run.segments)
    .flatMap((segment) => segment.modules)
    .find((module) => module.slot === "slot-coffee")?.lowerSlot;
  if (lower) {
    lines.push({
      ruleId: "coffee-gap-panel",
      severity: "info",
      messageKey: "rule.coffeeGapPanel",
      slot: "slot-coffee",
      params: {},
    });
  }
  // A drain the machine works without is said to be optional, in so many
  // words, rather than priced as needed or left out (Leo, round 73).
  if (roughInFor(coffee)?.points.some((point) => point.type === "drain" && point.optional)) {
    lines.push({
      ruleId: "coffee-drain-optional",
      severity: "info",
      messageKey: "rule.coffeeDrainOptional",
      slot: "slot-coffee",
      params: {},
    });
  }
  return lines;
}

/**
 * How much counter there is between the cooking surface and the oven tower.
 *
 * Eighteen inches is what that stretch is built at: a landing wide enough to
 * put a pan down on, and what the wall's spare inches go into before they go
 * anywhere else. A wall that cannot pay for it builds narrower, down to six —
 * still over the five the machine's sheet asks for, and still counter rather
 * than a cabinet — and that is worth a line, because standing in front of it
 * is the only other way to find out.
 */
function towerLanding(): Finding[] {
  const { counterIn, wantIn } = LAYOUT_LIMITS.towerSpacer;
  const segment = RUNS.flatMap((run) => run.segments).find((item) =>
    item.id.includes("tower-clearance"),
  );
  if (!segment) return [];

  const builtIn = round8((segment.to - segment.from) * 12);
  if (builtIn >= wantIn - 1e-6) return [];

  return [
    {
      ruleId: "tower-landing",
      severity: "info",
      messageKey: "rule.towerLanding",
      slot: "slot-range",
      params: { builtIn, wantIn, specIn: counterIn },
    },
  ];
}

/**
 * The line for what the wall was too short for, naming only what was left out
 * (D18; Leo, round 97: "只说实际省掉了哪台"). The microwave drawer an
 * over-the-range microwave takes out is not in the list it is given
 * (`OMITTED_FOR_WALL`), and is not said: the room was not too small for it.
 * The panel beside the appliance count says the same line.
 *
 * On one wall in its own words (round 98b-2, Leo: "要一字型自己的说法"): there
 * is no island to add there, and the wall to lengthen is the back wall. The
 * words are Leo's to give; until then a draft of CC's, marked so in the plan.
 */
export function omittedForWallKey(omitted: readonly SlotId[], shape: LayoutShape = "L"): string | null {
  const wine = omitted.includes("slot-wine");
  const microwave = omitted.includes("slot-microwave");
  const stem = shape === "one-wall" ? "rule.oneWallOmitted" : "rule.noIslandOmitted";
  if (wine && microwave) return stem;
  if (wine) return `${stem}Wine`;
  if (microwave) return `${stem}Microwave`;
  return null;
}

/**
 * Where the island's two machines went, when there is no island.
 *
 * A room without one still has to put the microwave drawer and the wine cabinet
 * somewhere, and where they end up is not obvious from looking: both are base
 * cabinets on the refrigerator's leg, the last two before its landing. Somebody
 * pricing the run needs to know that before they read the drawing, so it is a
 * line rather than a discovery.
 *
 * And when the leg would not take them even with everything on it at its
 * minimum, the room is built without them. That is the louder line of the two:
 * it is the one thing on this screen the customer did not ask for and cannot
 * see, and it comes with the two ways of getting them back.
 */
function noIslandFallback(): Finding[] {
  if (ISLAND.present) return [];

  const key = omittedForWallKey(OMITTED_FOR_WALL, LAYOUT_PARAMS.shape);
  if (key) {
    return [
      {
        ruleId: "no-island-omitted",
        severity: "warning",
        messageKey: key,
        // Filed under the machine it names, the first where it names both.
        slot: OMITTED_FOR_WALL[0],
        params: {},
      },
    ];
  }

  // Said only where both are machines of their own under the counter: A's and
  // C's microwave drawer and wine cabinet (Leo, round 99: "只在有微波抽屉和独立酒柜
  // 的套餐出现"). B's oven tower and wine column, and D's wine column, stand
  // where the package puts them, which is not what either line says.
  const underTheCounter = (slot: SlotId) => SLOT_BY_ID[slot] !== undefined && SLOT_BY_ID[slot].tallUnitFor === null;
  if (!underTheCounter("slot-wine") || !underTheCounter("slot-microwave")) return [];

  // On one wall both stand on the one run, between the refrigerator and the
  // cooking surface, and the L's line about which leg each finishes is not
  // true of it (round 98b-2; the words Leo's to give).
  if (LAYOUT_PARAMS.shape === "one-wall") {
    const placed = (["slot-wine", "slot-microwave"] as const).every((slot) =>
      RUNS.some((run) => run.segments.some((segment) => segment.slot === slot)),
    );
    return placed ? [{ ruleId: "no-island-fallback", severity: "info", messageKey: "rule.oneWallSpares", slot: "slot-microwave", params: {} }] : [];
  }

  // In a U both stand on the left leg, between the corner's counter and the
  // refrigerator's (U-1), and the L's line — beside the range, at the leg's
  // end — is not true of it either: the U's own (U-2; Leo, 2026-11-11, 「照写」).
  if (LAYOUT_PARAMS.shape === "U") {
    const placed = (["slot-wine", "slot-microwave"] as const).every((slot) =>
      RUNS.some((run) => run.segments.some((segment) => segment.slot === slot)),
    );
    return placed ? [{ ruleId: "no-island-fallback", severity: "info", messageKey: "rule.uSpares", slot: "slot-microwave", params: {} }] : [];
  }

  const runOf = (slot: SlotId) =>
    RUNS.find((run) => run.segments.some((segment) => segment.slot === slot))?.id;
  const wineRun = runOf("slot-wine");
  const microwaveRun = runOf("slot-microwave");
  if (!wineRun || !microwaveRun) return [];

  return [
    {
      ruleId: "no-island-fallback",
      severity: "info",
      messageKey: "rule.noIslandFallback",
      slot: "slot-microwave",
      params: { wineLegKey: `leg.${wineRun}`, microwaveLegKey: `leg.${microwaveRun}` },
    },
  ];
}

/**
 * Where the microwave's handle actually landed.
 *
 * The tower is cut to put it at the height asked for, and when that height is
 * outside what the machine's drawing allows the hole is clamped and the handle
 * lands somewhere else. That is a real answer rather than an error — but it is
 * the kind of thing nobody notices until they are standing in front of it, so
 * it says where the handle is, what was asked for, and the figure the sill was
 * chosen from.
 */
function microwaveReach(selection: Record<SlotId, Appliance>): Finding[] {
  // The oven tower's, wherever it stands — D's on one wall and in its L and U too since
  // 12e (Leo, 二: 「规矩写到一处以后一起补上，和 B、E 一样」) — when its oven hangs from the handle.
  const spec = Object.values(PACKAGE_SLOTS).find((candidate) => candidate && towerKindOf(candidate));
  const kind = towerKindOf(spec);
  const oven = spec ? selection[spec.slotId] : undefined;
  if (!spec || !kind || !oven || !isCombo(oven)) return [];
  const tower = towerSillFor(kind, LAYOUT_PARAMS, oven);
  if (!tower.held) return [];
  const asked = tower.askedIn + COMBO_OVEN.microwaveHandleIn;
  const sillIn = tower.sillIn;

  return [
    {
      ruleId: "microwave-reach",
      severity: "warning",
      messageKey: "rule.microwaveReach",
      slot: spec.slotId,
      params: {
        atIn: round8(comboHandleAt(sillIn)),
        askedIn: round8(asked),
        sillIn: round8(sillIn),
        lowIn: round8(COMBO_OVEN.sillIn.min + COMBO_OVEN.microwaveHandleIn),
        highIn: round8(COMBO_OVEN.sillIn.max + COMBO_OVEN.microwaveHandleIn),
      },
    },
  ];
}

/** Eighths of an inch, which is how a figure like this is written down. */
const round8 = (value: number) => Math.round(value * 8) / 8;

/**
 * How far an oven door reaches into the room when it is open.
 *
 * D11 rule 7's 42" aisle already covers it — 26-5/8" of door in a 42" walkway
 * leaves room to stand — but nobody reading a plan can see a door that is
 * shut, and a tower beside the cooking surface puts that door where the cook
 * is standing. So the figure is on the list rather than implied by another
 * one. From docs/reference/mem301ws-manual.png.
 */
function ovenDoorSwing(selection: Record<SlotId, Appliance>): Finding[] {
  const oven = selection["slot-microwave"];
  if (!oven || !isCombo(oven)) return [];

  return [
    {
      ruleId: "oven-door-swing",
      severity: "info",
      messageKey: "rule.ovenDoorSwing",
      slot: "slot-microwave",
      params: { reachIn: COMBO_OVEN.doorReachIn },
    },
  ];
}

/**
 * The door a column wears, when it is not the cabinetmaker's.
 *
 * A column is sold panel-ready and the front is a decision: the joiner's door,
 * or one of the manufacturer's two stainless panels. Which one this kitchen
 * has is the row's own finish, so this line follows the catalogue rather than
 * deciding anything — a panel-ready row says nothing here and wears the
 * kitchen's door instead.
 */
function columnDoorPanel(selection: Record<SlotId, Appliance>): Finding[] {
  const wine = selection["slot-wine"];
  // The two part numbers are the 18" column's panels, and nothing else's.
  if (!wine || !isColumn(wine) || wine.finish.includes("panel-ready") || wine.widthIn !== 18) {
    return [];
  }

  return [
    {
      ruleId: "column-door-panel",
      severity: "info",
      messageKey: "rule.columnDoorPanel",
      slot: "slot-wine",
      params: {
        handleless: COLUMN_DOOR_PANELS.handleless,
        handleReady: COLUMN_DOOR_PANELS.handleReady,
      },
    },
  ];
}

/**
 * A built-in column or refrigerator, or a dishwasher, chosen panel-ready
 * wears doors the cabinet maker makes, which this quote does not include —
 * in Leo's words (2026-10-28, 6), one line for each. The dishwasher is his
 * answer of 2026-10-29 (4): a panel-ready one in a package, Bosch's SHV for
 * one, says it too, and a stainless one does not.
 */
function panelsByCabinetMaker(selection: Record<SlotId, Appliance>): Finding[] {
  return SLOT_ORDER.flatMap((slotId) => {
    const appliance = selection[slotId];
    if (!appliance || !appliance.finish.includes("panel-ready")) return [];
    const takesPanels =
      isColumn(appliance) ||
      (appliance.category === "refrigerator" && appliance.installType.includes("built-in")) ||
      appliance.category === "dishwasher";
    if (!takesPanels) return [];
    return [
      {
        ruleId: `panels-by-cabinet-maker:${slotId}`,
        severity: "info" as const,
        messageKey: "rule.panelsByCabinetMaker",
        slot: slotId,
        params: {},
      },
    ];
  });
}

/**
 * Columns standing side by side, and how many joints there are between them.
 *
 * Round 101 (Leo, 2026-11-04, A-3 and A-6; item 5, 2026-11-05, 「不用，照
 * A-3」): the cases stand against each other with nothing between them, and
 * the list names no part and no width — the installation guide says how two
 * are joined. Not a rule anybody can fail, but a step somebody on site has to
 * do, once for each two columns that touch: B's refrigerator and wine column
 * one, D's three two, E's two one. Counted off the runs as they are built, so
 * it is what the room has. Filed under the first column of the first two, a
 * machine that is in the room. One joint is said in the singular and more in
 * the plural (Leo, 2026-11-05): `rule.columnJoints.one` and `.many`.
 */
function columnJoints(): Finding[] {
  const COLUMNS: SlotId[] = ["slot-freezer", "slot-fridge", "slot-wine"];
  const isColumnPiece = (segment: (typeof RUNS)[number]["segments"][number] | undefined) =>
    !!segment && segment.kind === "tall" && !!segment.slot && COLUMNS.includes(segment.slot) && !!SLOT_BY_ID[segment.slot];
  const joints = RUNS.flatMap((run) =>
    run.segments.flatMap((segment, index) => {
      const next = run.segments[index + 1];
      return isColumnPiece(segment) && isColumnPiece(next) && Math.abs(next!.from - segment.to) < 1e-9 ? [segment] : [];
    }),
  );
  if (joints.length === 0) return [];
  return [
    {
      ruleId: "column-joints",
      severity: "info",
      messageKey: joints.length === 1 ? "rule.columnJoints.one" : "rule.columnJoints.many",
      slot: joints[0].slot!,
      params: { count: joints.length },
    },
  ];
}

/** The extension a room taller than the chimney's own travel needs. */
function chimneyExtension(selection: Record<SlotId, Appliance>): Finding[] {
  const hood = selection["slot-hood"];
  if (!hood || !isChimney(hood)) return [];

  const slot = SLOT_BY_ID["slot-hood"];
  const canopyTop = slot.position[1] + applianceBox(slot, hood).h;
  // The chosen hood's own cover, from its sheet (round 90).
  const figures = chimneyOf(hood);
  const chimney = chimneyParts(canopyTop, figures);
  const riseIn = Math.round(chimney.rise * 120) / 10;

  // Below one section the chimney will not shorten: it is not a cut-to-fit
  // part, and the canopy or the ceiling has to move instead.
  if (chimney.tooLow) {
    return [
      {
        ruleId: "chimney-too-low",
        severity: "warning",
        messageKey: "rule.chimneyTooLow",
        slot: "slot-hood",
        params: { riseIn, sectionIn: figures.sectionIn },
      },
    ];
  }
  if (!chimney.needsExtension) return [];

  return [
    {
      ruleId: "chimney-extension",
      severity: "info",
      messageKey: "rule.chimneyExtension",
      slot: "slot-hood",
      params: {
        model: figures.extension,
        overIn: Math.round(chimney.shortIn * 10) / 10,
        riseIn,
      },
    },
  ];
}

/**
 * The gap a freestanding refrigerator's door needs against a return wall.
 *
 * Not a rule anybody can fail — the generator already left the space — but a
 * line the installer has to read, because three and a half inches of empty
 * wall looks like a mistake until somebody says what it is for. The 90-degree
 * stop is the manufacturer's answer to the same problem, and is offered rather
 * than specified. See docs/decisions.md D11 rule 11.
 */
function fridgeDoorClearance(): Finding[] {
  const segment = RUNS.flatMap((run) => run.segments).find((s) => s.slot === "slot-fridge");
  const filler = segment?.modules.find((module) => module.kind === "filler");
  if (!filler) return [];

  return [
    {
      ruleId: "fridge-door-clearance",
      severity: "info",
      messageKey: "rule.fridgeDoorClearance",
      slot: "slot-fridge",
      params: {
        gapIn: filler.widthIn,
        doorStop: LAYOUT_LIMITS.fridge.doorStop,
      },
    },
  ];
}
