/**
 * The shop's practice for a 240V circuit, in one place (item 12f).
 *
 * Leo, 2026-11-18, word for word in decisions.md (12f): 「一般的电流的插座240V标准，
 * 都是30A和50A，所以，即使电器是40A，但电工那里都会一般准备50A breaker」. Where it
 * applies, Leo, 2026-12-01: 「店里做法管所有 240V、电器要 40A 的地方，D 的 L 型和 U 型也管。」
 * Its bounds, Leo, 2026-12-02: 「240V、大于 30A、小于 50A → 50；别的都是 null。50A 以上的不许算成 50。」
 *
 * The manual's figure is the machine's own `requires.amps` and is never changed
 * here: the breaker is worked out from it for the words beside it. The checklist,
 * the spec card and the quote all ask this function; none works it out alone.
 */
export function shopBreakerFor(voltage: number, amps: number): number | null {
  if (voltage === 240 && amps > 30 && amps < 50) return 50;
  return null;
}

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** One row of the power line: its label (null: the page's own "Power") and its value. */
export interface PowerRow {
  label: string | null;
  value: string;
}

/**
 * The power line of the spec card and the quote. One row as it always was;
 * two where the shop's practice says something the manual does not (Leo,
 * 2026-12-01: 「店里做法那段话，清单写全，规格卡和配置单写短的。」): the manual's
 * figure, then the shop's breaker in the short words.
 */
export function powerRows(
  t: Translate,
  power: { voltage: number; amps: number; dedicated: boolean },
): PowerRow[] {
  const figure = `${power.voltage}V · ${power.amps}A` + (power.dedicated ? ` · ${t("spec.dedicated")}` : "");
  const breaker = shopBreakerFor(power.voltage, power.amps);
  if (breaker === null) return [{ label: null, value: figure }];
  return [
    { label: t("spec.powerManual"), value: figure },
    { label: t("spec.powerShop"), value: t("spec.shopBreaker", { breaker }) },
  ];
}
