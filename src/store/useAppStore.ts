import { create } from "zustand";
import {
  APPLIANCE_BY_ID,
  migrateBlower,
  migrateSelection,
} from "../data/catalogue";
import { DEFAULT_PACKAGE, PACKAGE_BY_ID, PACKAGE_SHAPE, packageInShape, setPackage, slotsKeptPerShape } from "../data/packages";
import { setActivePackage, setFridgeModel, setHoodModel, setLayoutParams, setLayoutParamsGrowing, setOvenModel, setRangeModel } from "../data/layoutState";
import { recordRangeModel } from "../data/cookingSurface";
import { recordFridgeModel } from "../data/fridgeMount";
import { recordTowerOven, towerSlotOf } from "../data/towerOven";
import { recordHoodModel } from "../data/hoodMount";
import { DEFAULT_PARAMS, oneWallWantedIn, paramLimitsFor, uWantedIn } from "../data/layoutTemplate";
import { wallToastKey } from "../ui/shapeControls";
import type { LayoutShape, RunId } from "../data/layoutShape";
import { inchesSpoken } from "../data/inches";
import type { LayoutParams, Refusal } from "../data/layoutTemplate";
import { LAYOUT_ISSUES, OMITTED_FOR_WALL, REQUESTED_PARAMS } from "../data/room";
import { packageSwitchLines, shapeSwitchLines } from "./shapeSwitch";
import type { Lang, Lighting, RenderMode, SlotId, UtilityType } from "../types";
import { readRails, readTab, writeRails, writeTab, type RightTab } from "./railState";
import {
  ACCENT_COLORS,
  ACCENT_RUNS,
  CABINET_COLORS,
  COUNTER_NAMES,
  FLOOR_NAMES,
  TILE_SIZES,
  WALL_FINISHES,
  paintFromName,
  type AccentRun,
  type CounterFinish,
  type FloorFinish,
  type TileSize,
  type Finishes,
} from "./finishes";
import { isShareLink } from "../data/linkVersion";
import type { WallFinish } from "../three/materials";

export interface ToastMessage {
  id: number;
  key: string;
  /**
   * Values for the message's placeholders, when it has any. A value whose name
   * ends in `Key` is itself a message key, translated before it is put in.
   */
  vars?: Record<string, string | number>;
  /** More than one sentence: shown in order, each a key and its values. */
  lines?: { key: string; vars?: Record<string, string | number> }[];
  /** What Undo puts back, when the toast offers it. */
  undo?: RoomSnapshot;
  /**
   * What the Undo button says: where it goes back to (round 98b-2) — the
   * package before, the room before, the shape before. Its words are Leo's
   * to give; until then each says "Undo".
   */
  undoLabel?: { key: string; vars?: Record<string, string | number> };
  /**
   * The L a shape switch back to the L had kept, for its Undo to keep again
   * (U-2): Undo puts the other shape back, and a switch to the L after it
   * comes back to the same L.
   */
  lRoom?: RoomSnapshot | null;
  /** Each of `lines` on a line of its own: a shape switch's walls (U-2, 9.3). */
  stacked?: boolean;
  /**
   * What a page opened from a share link could not show as the link had it,
   * one line each, or that the link could not be read at all. Stays until it
   * is closed, and offers no Undo: there was no room before it (D23).
   */
  notice?: NoticeLine[] | "unreadable";
  /**
   * What each of `notice`'s lines is about (`{item}`), one message key a
   * line, named when the link opened, the link's room standing: a switch
   * after it builds another room, whose openings may not have the link's
   * (link notice, 2026-12-03: D's link up, package A tapped — D's coffee
   * machine was looked for among A's openings and the notice failed).
   */
  noticeItems?: string[];
}

/**
 * One thing a share link had that the page does not show as it was: a model
 * not in the catalogue, a model or blower that does not go in its place, a
 * setting it could not use, or — since round 99d — a setting it does not have
 * at all. `field` is the link field's name (shareLink.ts);
 * `from` is what the link had, `to` what is shown, each in that field's terms.
 */
export interface NoticeLine {
  kind: "catalogue" | "fit" | "setting" | "missing";
  field: string;
  from?: string;
  to: unknown;
}

/** The room as it was before something changed it, for Undo. */
export interface RoomSnapshot {
  packageId: string;
  layoutParams: LayoutParams;
  selection: Record<SlotId, string>;
  blowerId: string | null;
}

interface AppState {
  lang: Lang;
  /**
   * The layout parameters as asked for, which is not always what is standing:
   * a combination the template refuses leaves the room alone and fills
   * `layoutIssues` instead. See docs/decisions.md D14.
   */
  layoutParams: LayoutParams;
  layoutIssues: Refusal[];
  /**
   * Bumped whenever the room actually changed. Everything derived from the
   * layout is a module value rather than state, so the pieces of the interface
   * that read it are keyed on this and rebuild when it moves.
   */
  layoutVersion: number;
  renderMode: RenderMode;
  lighting: Lighting;
  /** The finishes the room is shown in (finishes.ts; D12, D15). */
  finishes: Finishes;
  /**
   * Render quality. Dropped automatically when the frame rate will not hold,
   * which is the only thing allowed to change it besides ?quality= in the URL.
   */
  quality: Quality;
  /** Frames per second over the last second, for the ?debug=1 overlay. */
  fps: number;
  showCabinets: boolean;
  showLabels: boolean;
  /** Which utility layers are visible while in install mode. */
  visibleUtilities: Record<UtilityType, boolean>;
  /** The dimension lines, which are an install-mode layer of their own. */
  showDimensions: boolean;
  selectedSlot: SlotId | null;
  /** Which appliance fills each slot right now, by id. */
  /**
   * Which package the room is built to.
   *
   * It decides how wide every opening is, so it is upstream of the layout
   * rather than beside it: changing it regenerates the room. See D16.
   */
  packageId: string;
  selection: Record<SlotId, string>;
  /**
   * The blower specified with the hood, or null. A blower is an accessory
   * hanging off slot-hood rather than a slot of its own, so it lives beside the
   * selection instead of in it. See docs/decisions.md D6.
   */
  blowerId: string | null;
  /**
   * The L room as it stood when the shape was switched away from it, to put
   * back exactly when the shape comes back to the L (round 98b, Leo: "一字型切
   * 回 L 型：恢复客户原来在 L 型里的选择 … 房间和切换前一模一样"). Null in an L,
   * and after a package switch: the L kept is that package's.
   */
  lRoom: RoomSnapshot | null;
  /**
   * The model each shape last had in the openings that differ between shapes,
   * by package (round 98b-2, Leo: "开口不同的位置各记各的"). The openings that
   * are the same in both share the one selection and are not kept here.
   */
  shapePicks: Record<string, Partial<Record<LayoutShape, Partial<Record<SlotId, string>>>>>;
  /** Bumped to ask the camera rig to return to the default isometric view. */
  resetToken: number;
  /** Bumped by the +/- buttons; positive steps in, negative steps out. */
  zoomRequest: { token: number; direction: 1 | -1 };
  helpOpen: boolean;
  quoteOpen: boolean;
  /**
   * The slot whose spec card is open. Separate from `selectedSlot`: selecting
   * flies the camera, opening the card does not move it.
   */
  specSlot: SlotId | null;
  /**
   * Which side columns are open at desktop widths. The scene is the product,
   * so it keeps the screen: the configuration rail starts closed and the
   * appliance list can be folded away too. See docs/decisions.md D12.
   */
  leftOpen: boolean;
  rightOpen: boolean;
  /** Mobile drawer state; ignored at desktop widths. */
  mobilePanel: "none" | "list" | "config";
  /**
   * Which tab the right panel shows, and the phone sheet when it shows the
   * settings. Round 91 (railState.ts): Look by default, kept for the browser tab.
   */
  rightTab: RightTab;
  /**
   * The tab to go back to on leaving Install mode, when entering it jumped the
   * panel to Install; null when it did not, or when somebody chose a tab while
   * in Install, which then stays (Leo, round 91).
   */
  tabBeforeInstall: RightTab | null;
  toast: ToastMessage | null;
  /** Set when a render-mode switch starts, for the ?debug=1 overlay. */
  modeSwitchStartedAt: number | null;
  /** How long the last render-mode switch took to reach the screen, in ms. */
  modeSwitchMs: number | null;

  setLang: (lang: Lang) => void;
  setLayout: (patch: Partial<LayoutParams>) => void;
  setRenderMode: (mode: RenderMode) => void;
  setLighting: (lighting: Lighting) => void;
  setFinish: (patch: Partial<AppState["finishes"]>) => void;
  setQuality: (quality: Quality) => void;
  reportFps: (fps: number) => void;
  toggleCabinets: () => void;
  toggleLabels: () => void;
  toggleUtility: (type: UtilityType) => void;
  toggleDimensions: () => void;
  selectSlot: (slot: SlotId | null) => void;
  selectAppliance: (slot: SlotId, applianceId: string) => void;
  selectBlower: (blowerId: string | null) => void;
  setPackageId: (packageId: string) => void;
  /**
   * Change the layout's shape (round 98b). No control calls it yet — 98b-2
   * adds the switch — but a share link does. Returns the back wall when it
   * grew, for the switch to say so and offer Undo (D18).
   */
  setLayoutShape: (shape: LayoutShape) => { ok: boolean; grown: { fromIn: number; toIn: number } | null };
  resetView: () => void;
  requestZoom: (direction: 1 | -1) => void;
  setHelpOpen: (open: boolean) => void;
  setQuoteOpen: (open: boolean) => void;
  toggleLeft: () => void;
  toggleRight: () => void;
  openSpec: (slot: SlotId) => void;
  closeSpec: () => void;
  setMobilePanel: (panel: "none" | "list" | "config") => void;
  /** A tab chosen by somebody: it is kept, and it stays when Install mode ends. */
  setRightTab: (tab: RightTab) => void;
  showToast: (key: string, vars?: Record<string, string | number>) => void;
  dismissToast: () => void;
  /** Put back the room the current toast offers to undo. */
  undo: () => void;
  reportModeSwitch: (ms: number) => void;
}

let toastId = 0;

/**
 * The nine layout choices the Layout tab offers as buttons. Item 13 (Leo, 2026-11-30): one already chosen,
 * tapped again, builds nothing — and only these: 「setLayout 只挡 9 个布局选项，不挡滑杆的数。」 The sliders'
 * figures are checked this round, not mended (「滑杆拖回原来的数，这一轮只查不修」).
 */
const LAYOUT_CHOICES: readonly (keyof LayoutParams)[] = [
  "sinkLeg",
  "fridgeEnd",
  "fridgeEndAbuts",
  "cornerType",
  "housingStyle",
  "towerSide",
  "coffeeLeg",
  "hasIsland",
  "islandOrientation",
];

export type Quality = "high" | "low";
export {
  ACCENT_COLORS,
  CABINET_COLORS,
  TILE_SIZES,
  WALL_FINISHES,
  type AccentRun,
  type CounterFinish,
  type FloorFinish,
  type TileSize,
} from "./finishes";

/**
 * The finish a stretch of cabinetry is in, primary or accent.
 *
 * The one place that decides it. Anything drawn as cabinetry has to go through
 * here — the doors, the panels filling an appliance's opening, the front of a
 * panel-ready machine — because the alternative is what happened: a drawer
 * front under the microwave stayed the scheme's green while the room went navy,
 * for no reason except that it was written down somewhere else.
 */
export function cabinetPaint(
  finishes: { cabinet: string; accent: string; accentRun: AccentRun },
  run: RunId | "island",
) {
  const value = run === finishes.accentRun ? finishes.accent : finishes.cabinet;
  const token = cabinetToken(value);
  return { value, token, colour: token === "painted" ? value : undefined };
}

/** The finish token behind a swatch on either palette: paint, or the wood. */
export function cabinetToken(value: string) {
  return (
    [...CABINET_COLORS, ...ACCENT_COLORS].find((paint) => paint.value === value)?.token ??
    "painted"
  );
}

/**
 * The finishes the page opens in.
 *
 * From the query string, so a room in a particular set of finishes is a link:
 * `?cabinet=navy&counter=marble`. The screenshot runs need that, and so does
 * anybody sending a colleague the version they were looking at.
 */
function initialFinishes() {
  const defaults = {
    cabinet: CABINET_COLORS[0].value,
    accent: ACCENT_COLORS[0].value,
    accentRun: "none" as AccentRun,
    counter: "quartz-white" as CounterFinish,
    floor: "floor-oak" as FloorFinish,
    tileSize: "24x48" as TileSize,
    wall: "warm-grey" as WallFinish,
  };
  if (typeof window === "undefined") return defaults;

  const query = new URLSearchParams(window.location.search);
  // A share link is read whole by its own table, after the page has loaded
  // (round 94, openLink.ts); these older names are for screenshots.
  if (isShareLink(query)) return defaults;
  // A swatch by name, or a RAL number from the table: `?cabinet=ral6005`.
  return {
    cabinet: paintFromName(CABINET_COLORS, query.get("cabinet")) ?? defaults.cabinet,
    accent: paintFromName(ACCENT_COLORS, query.get("accent")) ?? defaults.accent,
    accentRun: ACCENT_RUNS.find((run) => run === query.get("accentRun")) ?? defaults.accentRun,
    counter: COUNTER_NAMES[query.get("counter") ?? ""] ?? defaults.counter,
    floor: FLOOR_NAMES[query.get("floor") ?? ""] ?? defaults.floor,
    tileSize: TILE_SIZES.find((size) => size === query.get("tile")) ?? defaults.tileSize,
    wall: WALL_FINISHES.find((paint) => paint === query.get("wall")) ?? defaults.wall,
  };
}

/** The room as it stands, for a toast to offer to put back. */
const snapshot = (state: {
  packageId: string;
  layoutParams: LayoutParams;
  selection: Record<SlotId, string>;
  blowerId: string | null;
}): RoomSnapshot => ({
  packageId: state.packageId,
  layoutParams: state.layoutParams,
  selection: state.selection,
  blowerId: state.blowerId,
});

/**
 * What a model that grew the wall says, with the room before it to undo to —
 * the refrigerator's since the fridge-front round, and the range's and the
 * hood's since the 9" round, where a rebuild on a slider's 6" wall grows it
 * (Leo, 2026-11-05, question 1). Null where nothing grew.
 */
function modelGrewToast(
  grown: { key: "backWallIn" | "leftWallIn"; toIn: number }[] | undefined,
  before: RoomSnapshot,
  built: boolean,
): ToastMessage | null {
  if (!grown || grown.length === 0) return null;
  return {
    id: ++toastId,
    key: "toast.modelGrew",
    lines: grown.map((growth) => ({
      key: "toast.modelGrew",
      vars: {
        // In a U the left wall is both side walls (U-2).
        wallKey: wallToastKey(growth.key, before.layoutParams.shape),
        toIn: inchesSpoken(growth.toIn),
      },
    })),
    undo: built ? before : undefined,
    undoLabel: { key: "toast.undo.layout" },
  };
}

/**
 * The hood, the cooking surface and the refrigerator a room is built round,
 * recorded for a package in a shape before the room is generated (round 98b):
 * the run stands under what is chosen (rounds 83, 87, 89).
 */
function recordModels(selection: Record<SlotId, string>, packageId: string, shape: LayoutShape) {
  recordHoodModel(APPLIANCE_BY_ID[selection["slot-hood"]], packageId, shape);
  recordRangeModel(packageId, APPLIANCE_BY_ID[selection["slot-range"]], shape);
  recordFridgeModel(APPLIANCE_BY_ID[selection["slot-fridge"]], packageId, shape);
  const tower = towerSlotOf(PACKAGE_BY_ID[packageId]);
  recordTowerOven(tower ? APPLIANCE_BY_ID[selection[tower]] : undefined, packageId, shape);
}

/** The switches a room can grow for, each with the words for why. */
const GROW_REASONS = [
  "fridgeEndAbuts",
  "towerSide",
  "sinkLeg",
  "fridgeEnd",
  "coffeeLeg",
  "cornerType",
  "housingStyle",
  "hasIsland",
  "islandOrientation",
  "windows",
  "sinkUnderWindow",
] as const;

/** Why a wall grew, as a message key: the first switch in the change that has words. */
const growReasonKey = (patch: Partial<LayoutParams>) => {
  const key = GROW_REASONS.find((name) => name in patch);
  return key ? `toast.growReason.${key}` : "toast.growReason.other";
};

/**
 * Where quality starts.
 *
 * A phone starts low and is measured up rather than starting high and being
 * caught out: the first second of a hitching scene is the second somebody
 * decides the app is slow. `?quality=` overrides both, for screenshots.
 */
function initialQuality(): Quality {
  if (typeof window === "undefined") return "high";
  const asked = new URLSearchParams(window.location.search).get("quality");
  if (asked === "high" || asked === "low") return asked;
  return window.matchMedia("(max-width: 767px)").matches ? "low" : "high";
}

/**
 * A page opened with `?qualityLock=1` keeps the tier it opened at: the guard
 * counts the frames and never drops it. Round 100, Leo — for the pixel proofs
 * only, which shoot every state twice and found 22 of 45 differing from their
 * own build's other run, most likely a drop mid-shot. On no control and in no
 * share link; a page opened without it is as it was.
 */
export const QUALITY_LOCKED =
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("qualityLock") === "1";

// The cabinet over a canopy stands on the chosen hood's own top (round 78), so
// the data layer is told which hood the page opens with before anything draws.
setHoodModel(APPLIANCE_BY_ID[migrateSelection(DEFAULT_PACKAGE)["slot-hood"]]);

export const useAppStore = create<AppState>((set, get) => ({
  lang: "en",
  layoutParams: REQUESTED_PARAMS,
  layoutIssues: LAYOUT_ISSUES,
  layoutVersion: 0,
  renderMode: "realistic",
  lighting: "day",
  finishes: initialFinishes(),
  quality: initialQuality(),
  fps: 0,
  showCabinets: true,
  showLabels: true,
  visibleUtilities: { gas: true, power: true, water: true, duct: true },
  showDimensions: true,
  selectedSlot: null,
  packageId: DEFAULT_PACKAGE.id,
  // Starts from the package's default and is the single source of truth from
  // then on; the scene, the summary and the utility layers all read it.
  selection: migrateSelection(DEFAULT_PACKAGE),
  blowerId: DEFAULT_PACKAGE.defaultBlower,
  lRoom: null,
  shapePicks: {},
  resetToken: 0,
  zoomRequest: { token: 0, direction: 1 },
  helpOpen: false,
  quoteOpen: false,
  specSlot: null,
  // The list closed and Configuration open, unless this tab has already been
  // told otherwise. See railState.ts and docs/decisions.md D12.
  ...readRails(),
  mobilePanel: "none",
  rightTab: readTab(),
  tabBeforeInstall: null,
  toast: null,
  modeSwitchStartedAt: null,
  modeSwitchMs: null,

  setLang: (lang) => set({ lang }),
  // The selection is keyed by slot id and the slot ids do not change with the
  // parameters, so which appliance is in which opening survives a rebuild
  // without being carried across.
  setLayout: (patch) => {
    // Item 13: a layout choice already chosen, tapped again, changes nothing (`LAYOUT_CHOICES`).
    const keys = Object.keys(patch) as (keyof LayoutParams)[];
    if (keys.length > 0 && keys.every((key) => LAYOUT_CHOICES.includes(key) && patch[key] === get().layoutParams[key])) return;
    const before = snapshot(get());
    const built = get().layoutIssues.length === 0;
    const asked = { ...before.layoutParams, ...patch };
    // One leg will not carry the sink and the refrigerator both, so moving one
    // onto the other's leg pushes that one across. Whichever was just asked
    // for wins; the other yields. Asking for the pair directly still refuses,
    // with the reason, which is what a link in the query string gets.
    if (asked.fridgeEnd === asked.sinkLeg) {
      const other = asked.sinkLeg === "back" ? "left" : "back";
      if (patch.fridgeEnd) asked.sinkLeg = other;
      else if (patch.sinkLeg) asked.fridgeEnd = other;
    }
    // A wall slider is somebody asking for that length, and a length that will
    // not build is refused on its own terms. Anything else that needs more wall
    // than the room has gets it, and says so. Round 34.
    const setsAWall = "backWallIn" in patch || "leftWallIn" in patch;
    // The slider's room may have D11 rule 12's counter at 6" (the 9" round,
    // Leo, 2026-11-05, 乙); any other change builds it to 9", growing the wall.
    const result = setsAWall
      ? { ...setLayoutParams(asked, { dragged: true }), params: asked, grown: [] }
      : setLayoutParamsGrowing(asked);
    set((s) => ({
      layoutParams: result.params,
      layoutIssues: result.reasons,
      layoutVersion: result.ok ? s.layoutVersion + 1 : s.layoutVersion,
      toast:
        result.grown.length > 0
          ? {
              id: ++toastId,
              key: "toast.wallGrew",
              lines: result.grown.map((growth) => ({
                key: "toast.wallGrew",
                vars: {
                  wallKey: wallToastKey(growth.key, asked.shape),
                  fromIn: inchesSpoken(growth.fromIn),
                  toIn: inchesSpoken(growth.toIn),
                  reasonKey: growReasonKey(patch),
                },
              })),
              // Only a room that was standing can be gone back to.
              undo: built ? before : undefined,
              undoLabel: { key: "toast.undo.layout" },
            }
          : s.toast,
    }));
  },
  setRenderMode: (renderMode) => {
    const was = get().renderMode;
    if (was === renderMode) return;
    // Install mode brings the Install tab forward, and leaving it puts back
    // the tab that was showing — unless somebody chose a tab meanwhile, which
    // then stays (Leo, round 80's plan, decision 4, and round 91).
    const tabs =
      renderMode === "install"
        ? get().rightTab === "install"
          ? {}
          : { rightTab: "install" as const, tabBeforeInstall: get().rightTab }
        : was === "install" && get().tabBeforeInstall
          ? { rightTab: get().tabBeforeInstall!, tabBeforeInstall: null }
          : {};
    set({ renderMode, modeSwitchStartedAt: performance.now(), ...tabs });
    get().showToast(`mode.toast.${renderMode}`);
  },
  setLighting: (lighting) => set({ lighting }),
  setFinish: (patch) => set((s) => ({ finishes: { ...s.finishes, ...patch } })),
  setQuality: (quality) => set({ quality }),
  reportFps: (fps) => set({ fps }),
  toggleCabinets: () => set((s) => ({ showCabinets: !s.showCabinets })),
  toggleLabels: () => set((s) => ({ showLabels: !s.showLabels })),
  toggleUtility: (type) =>
    set((s) => ({
      visibleUtilities: { ...s.visibleUtilities, [type]: !s.visibleUtilities[type] },
    })),
  toggleDimensions: () => set((s) => ({ showDimensions: !s.showDimensions })),
  // The mobile sheet is half height, so selecting an appliance leaves it open;
  // the fly-in happens in the half of the screen the sheet does not cover.
  selectSlot: (selectedSlot) => set({ selectedSlot }),
  selectAppliance: (slot, applianceId) => {
    // Item 13 (Leo, 2026-11-30): the model already chosen, chosen again, changes nothing — in every opening
    // (「选机型的挡管所有开口，前提是证明别的开口行为不变」; the others were already unchanged, sameChoice13.test.ts).
    // The hood was the one that built the room again; and the camera still stands where a swap put it, so
    // closing the card then takes it to the reset view (「再点一次已选中的不算重建；之后关卡片，镜头回重置视角」).
    if (get().selection[slot] === applianceId) return;
    if (slot === "slot-range") {
      // A rangetop stands on a base cabinet and a range on the floor (round
      // 83): changing one for the other changes what the run orders under it,
      // so the room is generated again where it stands. A range for a range
      // changes nothing in the run.
      // Where the walls stand are short for it — a wall a slider dragged until
      // rule 12's counter was 6" — the wall grows to 9" and says so, as the
      // refrigerator's does (the 9" round, question 1).
      const before = snapshot(get());
      const built = get().layoutIssues.length === 0;
      const result = setRangeModel(APPLIANCE_BY_ID[applianceId], get().packageId);
      if (!result.ok) {
        set({ layoutIssues: result.reasons });
        return;
      }
      set((s) => ({
        selection: { ...s.selection, [slot]: applianceId },
        ...(result.params ? { layoutParams: result.params } : {}),
        layoutVersion: result.rebuilt ? s.layoutVersion + 1 : s.layoutVersion,
        toast: modelGrewToast(result.grown, before, built) ?? s.toast,
      }));
      return;
    }
    if (slot === towerSlotOf(PACKAGE_BY_ID[get().packageId])) {
      // An oven whose standard cutout is taller than the tower was built for
      // opens the tower to it, and the cabinet over it is that much shorter
      // (Leo, 2026-11-09, 甲): the room is generated again where it stands.
      const result = setOvenModel(APPLIANCE_BY_ID[applianceId], get().packageId);
      if (!result.ok) {
        set({ layoutIssues: result.reasons });
        return;
      }
      set((s) => ({
        selection: { ...s.selection, [slot]: applianceId },
        ...(result.params ? { layoutParams: result.params } : {}),
        layoutVersion: result.rebuilt ? s.layoutVersion + 1 : s.layoutVersion,
      }));
      return;
    }
    if (slot === "slot-fridge") {
      // A built-in stands in an enclosure and a counter-depth machine among
      // rule 11's parts, each to its own height (round 89): changing one for
      // the other generates the room again where it stands. One that needs
      // more wall gets it, and says so in Leo's words with an Undo (the
      // fridge-front round; Leo, 2026-10-24, 5, and 2026-10-27, 6).
      const before = snapshot(get());
      const built = get().layoutIssues.length === 0;
      const result = setFridgeModel(APPLIANCE_BY_ID[applianceId], get().packageId);
      if (!result.ok) {
        set({ layoutIssues: result.reasons });
        return;
      }
      set((s) => ({
        selection: { ...s.selection, [slot]: applianceId },
        layoutParams: result.params,
        layoutVersion: result.rebuilt ? s.layoutVersion + 1 : s.layoutVersion,
        toast: modelGrewToast(result.grown, before, built) ?? s.toast,
      }));
      return;
    }
    if (slot !== "slot-hood") {
      set((s) => ({ selection: { ...s.selection, [slot]: applianceId } }));
      return;
    }
    // A different hood is a different cabinet over it (round 78): the carcass
    // is re-cut and the room redrawn. A hood that hangs differently — an
    // insert in a housing, a chimney with nothing over it — has the room
    // generated again where it stands (round 87). The camera and every other
    // choice stay as they are.
    const before = snapshot(get());
    const built = get().layoutIssues.length === 0;
    const result = setHoodModel(APPLIANCE_BY_ID[applianceId], get().packageId);
    if (!result.ok) {
      set({ layoutIssues: result.reasons });
      return;
    }
    set((s) => ({
      selection: { ...s.selection, [slot]: applianceId },
      ...(result.params ? { layoutParams: result.params } : {}),
      layoutVersion: s.layoutVersion + 1,
      toast: modelGrewToast(result.grown, before, built) ?? s.toast,
    }));
  },
  selectBlower: (blowerId) => set({ blowerId }),

  /**
   * Change the package the room is built to.
   *
   * The room is regenerated first, because a package that will not fit the
   * walls as they stand is refused and the switch does not happen — the same
   * bargain a refused slider makes. What was chosen carries across by slot id:
   * a dishwasher stays a dishwasher, and only a model that no longer fits the
   * opening falls back to the new package's own default.
   */
  setPackageId: (packageId) => {
    const entry = PACKAGE_BY_ID[packageId];
    if (!entry?.available) return;
    // Item 13 (Leo, 2026-11-30): the package already chosen, tapped again, changes nothing — the card stays
    // open and a switch's toast keeps its Undo (「再点一次已选中的套餐，完全不动，卡片也不关。」「再点一次已选中的套餐，退回的提示留着。」).
    if (packageId === get().packageId) return;

    const before = snapshot(get());
    const built = get().layoutIssues.length === 0;
    const result = setActivePackage(packageId);
    if (!result.ok) {
      set({ layoutIssues: result.reasons });
      return;
    }
    set((s) => {
      // In the shape the room is in (round 98b): on one wall, each package as
      // that shape builds it.
      const shape = s.layoutParams.shape;
      const shaped = packageInShape(entry, shape);
      const selection = migrateSelection(shaped, s.selection, packageInShape(PACKAGE_BY_ID[s.packageId], shape));
      const hood = APPLIANCE_BY_ID[selection["slot-hood"]];
      setHoodModel(hood);
      // The range carried across installs the way the new slot does, so the
      // run already stands right under it; recorded so the package's next
      // rebuild reads the range on screen (round 83).
      if (selection["slot-range"]) setRangeModel(APPLIANCE_BY_ID[selection["slot-range"]], packageId);
      // And the refrigerator, which a switch carries across only when it is
      // built in the way the new slot is (round 89).
      if (selection["slot-fridge"]) setFridgeModel(APPLIANCE_BY_ID[selection["slot-fridge"]], packageId);
      // And the tower's oven, whose cutout may open the tower (Leo, 2026-11-09, 甲).
      const tower = towerSlotOf(PACKAGE_BY_ID[packageId]);
      if (tower && selection[tower]) setOvenModel(APPLIANCE_BY_ID[selection[tower]], packageId);
      // The walls that changed, as a shape switch says them (Leo, 2026-11-12, on
      // U-2's seven points, 7, for the U; item 10, 2026-11-13, answers 1 and 6,
      // for the L and one wall); none changed, nothing said (point 1). The room
      // before is the one the sliders showed; after, the one built.
      const lines = packageSwitchLines(entry.name[s.lang] ?? entry.name.en, s.layoutParams, {
        backWallIn: REQUESTED_PARAMS.backWallIn,
        leftWallIn: REQUESTED_PARAMS.leftWallIn,
        shape,
      });
      const undoLabel = {
        key: "toast.undo.package",
        vars: { package: PACKAGE_BY_ID[s.packageId]?.name[s.lang] ?? s.packageId },
      };
      return {
        packageId,
        selection,
        blowerId: migrateBlower(shaped, hood, s.blowerId),
        // The L kept is the package left's; a new package's L is its own.
        lRoom: null,
        // The room the package landed in, which is not always the one it was
        // offered. Leaving the panel's own copy on the old figures meant the
        // next thing the customer touched was judged against a room that no
        // longer existed, and refused.
        layoutParams: result.adjusted
          ? { ...s.layoutParams, ...result.adjusted }
          : s.layoutParams,
        layoutIssues: [],
        layoutVersion: s.layoutVersion + 1,
        selectedSlot: null,
        // A package that needed a longer wall got one. The room is the
        // customer's, so the change is announced rather than slipped in.
        // Only a wall that grew: the package's own arrangement moving the sink
        // to the other leg is not the room getting bigger (round 60).
        // toast.roomGrew, which named both walls whether they had moved or not,
        // and a left wall on one wall, is retired (item 10, answer 5).
        toast: lines
          ? {
              id: ++toastId,
              key: lines[0].key,
              lines,
              stacked: true,
              undo: built ? before : undefined,
              undoLabel,
            }
          : // A toast that offers Undo is about the room before this switch —
            // "Package D needs a longer run", and Undo back to where D came
            // from — and is not true of the package now on screen. Anything
            // else, a mode hint, is left to finish.
            s.toast?.undo
            ? null
            : s.toast,
      };
    });
  },
  setLayoutShape: (shape) => {
    const s = get();
    const was = s.layoutParams.shape;
    if (shape === was) return { ok: true, grown: null };
    const before = snapshot(s);
    const written = PACKAGE_BY_ID[s.packageId];
    const from = packageInShape(written, was);
    const to = packageInShape(written, shape);

    // The models, by Leo's rule (round 98b-2): an opening that differs between
    // the shapes takes the model last chosen for it in the shape arrived in, or
    // that shape's own; an opening the same in both keeps the one choice,
    // wherever it was made. Package D on one wall: its three narrow columns and
    // MEM301WS; package E: HMCB36WS — and the L's back, coming back.
    const kept = slotsKeptPerShape(written, shape === "L" ? was : shape);
    const picksHere = Object.fromEntries(
      from.slots.filter((slot) => kept.includes(slot.slotId)).map((slot) => [slot.slotId, s.selection[slot.slotId]]),
    ) as Partial<Record<SlotId, string>>;
    const picks = { ...s.shapePicks, [s.packageId]: { ...s.shapePicks[s.packageId], [was]: picksHere } };
    const remembered = picks[s.packageId]?.[shape] ?? {};
    const selection = Object.fromEntries(
      to.slots.map((slot) => [
        slot.slotId,
        kept.includes(slot.slotId)
          ? (remembered[slot.slotId] ?? to.defaultSelection[slot.slotId]!)
          : (s.selection[slot.slotId] ?? to.defaultSelection[slot.slotId]!),
      ]),
    ) as Record<SlotId, string>;
    const hood = APPLIANCE_BY_ID[selection["slot-hood"]];
    recordModels(selection, s.packageId, shape);

    // Back to the L it left: exactly that room (Leo, round 98b: "房间和切换前一
    // 模一样"), with the models above.
    if (shape === "L" && s.lRoom?.packageId === s.packageId) {
      const back = s.lRoom;
      const result = setLayoutParams(back.layoutParams, { dragged: true });
      if (!result.ok) {
        recordModels(s.selection, s.packageId, was);
        set({ layoutIssues: result.reasons });
        return { ok: false, grown: null };
      }
      // Said, wall by wall, and undone, as every switch is (U-2; Leo,
      // 2026-11-11: 「退回（Undo）要能回到切换前的形状和墙长」); its Undo keeps
      // this L for the next switch back.
      const lines = shapeSwitchLines(s.layoutParams, back.layoutParams, []);
      const built = s.layoutIssues.length === 0;
      set((now) => ({
        selection,
        blowerId: migrateBlower(to, hood, now.blowerId),
        layoutParams: back.layoutParams,
        layoutIssues: [],
        layoutVersion: now.layoutVersion + 1,
        selectedSlot: null,
        lRoom: null,
        shapePicks: picks,
        toast: lines
          ? {
              id: ++toastId,
              key: lines[0].key,
              lines,
              stacked: true,
              undo: built ? before : undefined,
              undoLabel: { key: "toast.undo.toShape", vars: { shapeKey: `topbar.shape.${was}` } },
              lRoom: back,
            }
          : now.toast?.undo
            ? null
            : now.toast,
      }));
      return { ok: true, grown: null };
    }
    // The wall the package needs in this shape, never shorter than it stands
    // (D18); the L's own ceiling where it comes back to an L it did not leave.
    const limits = paramLimitsFor(shape);
    // A U grows both its back wall and its side walls to what the package's U
    // wants (`uWantedIn`), and no further than the U's own sliders go (U-2).
    const u = shape === "U" ? uWantedIn({ ...s.layoutParams, shape }, written) : null;
    const backWallIn =
      shape === "one-wall"
        ? Math.max(s.layoutParams.backWallIn, oneWallWantedIn(s.layoutParams, written))
        : u
          ? Math.min(Math.max(s.layoutParams.backWallIn, u.backWallIn), limits.backWallIn.max)
          : Math.min(s.layoutParams.backWallIn, limits.backWallIn.max);
    const leftWallIn = u
      ? Math.min(Math.max(s.layoutParams.leftWallIn, u.leftWallIn), limits.leftWallIn.max)
      : s.layoutParams.leftWallIn;
    let result = setLayoutParamsGrowing({ ...s.layoutParams, shape, backWallIn, leftWallIn });
    // An L with none kept — the package changed in the other shape, whose walls
    // were the last package's L's — where those walls will not do: the
    // package's own L walls (U-2; Leo, 2026-11-11, B: 「切换形状永远成功」, and 乙:
    // 「放不下……才调」). The switch refused here before, in 14 ways from one
    // wall (the plan's section 2.1, the after-a-package-switch probe).
    if (!result.ok && shape === "L") {
      const own = written.defaultLayout;
      result = setLayoutParamsGrowing({
        ...s.layoutParams,
        ...own,
        shape,
        // A package that names no walls is built at the ordinary L's (A, C).
        backWallIn: own.backWallIn ?? DEFAULT_PARAMS.backWallIn,
        leftWallIn: own.leftWallIn ?? DEFAULT_PARAMS.leftWallIn,
      });
    }
    if (!result.ok) {
      recordModels(s.selection, s.packageId, was);
      set({ layoutIssues: result.reasons });
      return { ok: false, grown: null };
    }
    const backGrew = result.params.backWallIn > s.layoutParams.backWallIn;
    const sidesGrew = shape === "U" && result.params.leftWallIn > s.layoutParams.leftWallIn;
    const built = s.layoutIssues.length === 0;
    // Every wall that changed, lengthened or cut to the shape's top, from and
    // to (Leo, 2026-11-11, 乙 and the words of 9.3); and what even the top
    // leaves out, where it does — never an L's own (round 98b's L comes back
    // as it was, and an L's island is its own matter).
    const lines = shapeSwitchLines(s.layoutParams, result.params, shape === "L" ? [] : OMITTED_FOR_WALL);
    set((now) => ({
      selection,
      blowerId: migrateBlower(to, hood, now.blowerId),
      layoutParams: result.params,
      layoutIssues: [],
      layoutVersion: now.layoutVersion + 1,
      selectedSlot: null,
      lRoom: was === "L" ? before : now.lRoom,
      shapePicks: picks,
      // D1's fourth reason (Leo, 2026-11-11: 「切到 U 时镜头自动转到正前方」):
      // into a U the camera goes to the U's default view, as the reset button
      // takes it; to an L or one wall it stays where it is.
      resetToken: shape === "U" ? now.resetToken + 1 : now.resetToken,
      // Said, and undone, as a package switch is (Leo, round 98b: "形状切换用同
      // 一种提示"): one notice for every shape, a line for each wall (U-2, 9.3).
      toast: lines
        ? {
            id: ++toastId,
            key: lines[0].key,
            lines,
            stacked: true,
            undo: built ? before : undefined,
            undoLabel: { key: "toast.undo.toShape", vars: { shapeKey: `topbar.shape.${was}` } },
          }
        : now.toast?.undo
          ? null
          : now.toast,
    }));
    return {
      ok: true,
      grown: sidesGrew
        ? { fromIn: s.layoutParams.leftWallIn, toIn: result.params.leftWallIn }
        : backGrew
          ? { fromIn: s.layoutParams.backWallIn, toIn: result.params.backWallIn }
          : null,
    };
  },
  resetView: () => set((s) => ({ resetToken: s.resetToken + 1, selectedSlot: null })),
  requestZoom: (direction) =>
    set((s) => ({ zoomRequest: { token: s.zoomRequest.token + 1, direction } })),
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  setQuoteOpen: (quoteOpen) => set({ quoteOpen }),
  toggleLeft: () =>
    set((s) => {
      const rails = { leftOpen: !s.leftOpen, rightOpen: s.rightOpen };
      writeRails(rails);
      return rails;
    }),
  toggleRight: () =>
    set((s) => {
      const rails = { leftOpen: s.leftOpen, rightOpen: !s.rightOpen };
      writeRails(rails);
      return rails;
    }),
  openSpec: (specSlot) => set({ specSlot }),
  closeSpec: () => set({ specSlot: null }),
  setMobilePanel: (mobilePanel) => set({ mobilePanel }),
  setRightTab: (rightTab) => {
    writeTab(rightTab);
    set({ rightTab, tabBeforeInstall: null });
  },
  showToast: (key, vars) => set({ toast: { id: ++toastId, key, vars } }),
  dismissToast: () => set({ toast: null }),
  undo: () => {
    const back = get().toast?.undo;
    if (!back) return;
    // The package first, because it decides every opening the room is built
    // round; then the exact room and choices that were standing, which built
    // then and builds now.
    if (back.packageId !== get().packageId) setActivePackage(back.packageId);
    // In the shape the room put back was in (round 98b), so the choices below
    // are recorded for the package as that shape builds it.
    if (back.layoutParams.shape !== PACKAGE_SHAPE) setPackage(back.packageId, back.layoutParams.shape);
    setHoodModel(APPLIANCE_BY_ID[back.selection["slot-hood"]]);
    recordRangeModel(back.packageId, APPLIANCE_BY_ID[back.selection["slot-range"]]);
    recordFridgeModel(APPLIANCE_BY_ID[back.selection["slot-fridge"]], back.packageId);
    const backTower = towerSlotOf(PACKAGE_BY_ID[back.packageId]);
    recordTowerOven(backTower ? APPLIANCE_BY_ID[back.selection[backTower]] : undefined, back.packageId);
    // The room as it was, a slider's 6" beside the tower included.
    const result = setLayoutParams(back.layoutParams, { dragged: true });
    const kept = get().toast?.lRoom;
    set((s) => ({
      // A U put back is a switch into it (D1's fourth reason, U-2).
      resetToken: back.layoutParams.shape === "U" && s.layoutParams.shape !== "U" ? s.resetToken + 1 : s.resetToken,
      packageId: back.packageId,
      selection: back.selection,
      blowerId: back.blowerId,
      layoutParams: back.layoutParams,
      layoutIssues: result.reasons,
      layoutVersion: s.layoutVersion + 1,
      selectedSlot: null,
      toast: null,
      // Back in an L there is no other shape's room to keep (round 98b-2);
      // out of the L a switch had come back to, that L again (U-2).
      lRoom: back.layoutParams.shape === "L" ? null : kept !== undefined ? kept : s.lRoom,
    }));
  },
  reportModeSwitch: (ms) => set({ modeSwitchMs: Math.round(ms), modeSwitchStartedAt: null }),
}));
