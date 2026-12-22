/**
 * The Autotrainer's numbers and aids (ft_1_35 rules 18 and 20): one rules object, a tunable of the System config page's Learn
 * group, and the teacher's per-player map merged over it each time the director reads it (`autotrainRulesFor`). Pure.
 */

/**
 * `AX-3 provisional` (ft_1_35 rule 20): a bar is at tempo no slower than `slowBy` below the pass tempo and rushes from `rushBy`
 * above it; a walk starts at `walkStart` of the pass tempo; a fix ends after `fixLaps` clean laps in a row, with a Wait lap
 * after `fixWaitAfter` laps with a wrong key; `struggleBars` bad bars in the last four start a walk; the tempo rises after
 * `holdPasses` counted passes in a row (within the accuracy line); it moves `tempoStep` percent of the written tempo at a time; `plateauPasses` complete passes with
 * none counted stop the session; a medal by share from `bronzeFrom` and `silverFrom` (gold at 1). `lapsMax`, a builder's
 * guard: a fix or a walk ends after this many laps, so no session runs without end.
 */
export const AUTOTRAIN_RULES = {
  slowBy: 0.05, rushBy: 0.15, walkStart: 0.8, fixLaps: 2, fixWaitAfter: 3, struggleBars: 2, holdPasses: 2, tempoStep: 5,
  plateauPasses: 3, bronzeFrom: 0.8, silverFrom: 0.9, lapsMax: 12,
};

export type AutotrainNumber = keyof typeof AUTOTRAIN_RULES;

/** What a tunable of `AUTOTRAIN_RULES` may be: the System config page's bounds, which also keep a teacher's number in. */
export interface AutotrainBound {
  readonly unit: 'share' | 'count' | 'percent';
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly note: string;
}

/** `AX-3 provisional`: the bounds of each number; `silverFrom` stays below 1, so the medals' order holds. */
export const AUTOTRAIN_BOUNDS: Readonly<Record<AutotrainNumber, AutotrainBound>> = {
  slowBy: { unit: 'share', min: 0, max: 0.5, step: 0.01, note: 'Autotrainer: a bar is at tempo no slower than this share below the pass tempo' },
  rushBy: { unit: 'share', min: 0.01, max: 1, step: 0.01, note: 'Autotrainer: a bar this share faster than the pass tempo rushes: the pass is asked again from it' },
  walkStart: { unit: 'share', min: 0.3, max: 1, step: 0.05, note: 'Autotrainer: a walk starts at this share of the pass tempo' },
  fixLaps: { unit: 'count', min: 1, max: 10, step: 1, note: 'Autotrainer: clean laps in a row that end a fix' },
  fixWaitAfter: { unit: 'count', min: 1, max: 20, step: 1, note: 'Autotrainer: laps of a fix with a wrong key before one lap in Wait mode with no click' },
  struggleBars: { unit: 'count', min: 1, max: 4, step: 1, note: 'Autotrainer: uneven or slow bars within the last four played that start a walk' },
  holdPasses: { unit: 'count', min: 1, max: 10, step: 1, note: 'Autotrainer: passes in a row within the accuracy line at the pass tempo before it rises' },
  tempoStep: { unit: 'percent', min: 1, max: 25, step: 1, note: 'Autotrainer: percent of the written tempo the pass tempo moves at a time' },
  plateauPasses: { unit: 'count', min: 1, max: 20, step: 1, note: 'Autotrainer: complete passes at one tempo with none counted that stop the session' },
  bronzeFrom: { unit: 'share', min: 0.3, max: 0.99, step: 0.01, note: 'Autotrainer: a target from this share of the written tempo earns bronze' },
  silverFrom: { unit: 'share', min: 0.3, max: 0.99, step: 0.01, note: 'Autotrainer: from this share silver (gold at the written tempo)' },
  lapsMax: { unit: 'count', min: 2, max: 50, step: 1, note: 'Autotrainer: a fix or a walk ends after this many laps' },
};

/** The aids the teacher switches per player (rule 18); with one off the director goes on without it. */
export const AUTOTRAIN_AIDS = ['passClick', 'waitLap', 'walk', 'walkLane', 'slowerAfterHard', 'finalSilent'] as const;
export type AutotrainAid = (typeof AUTOTRAIN_AIDS)[number];

/** The rules the director reads for one player: the numbers in force, and each aid on or off. */
export type AutotrainRules = { -readonly [K in AutotrainNumber]: number } & { aids: Readonly<Record<AutotrainAid, boolean>> };

/** The teacher's per-player map (`LearnSettings.autotrain`): only what is set; a blank number keeps the System config value. */
export interface AutotrainSettings {
  numbers?: Partial<Record<AutotrainNumber, number>> | undefined;
  aids?: Partial<Record<AutotrainAid, boolean>> | undefined;
}

/** Numbers that must rise in this order (rule 20), for the System config page and a teacher's set alike. */
export const AUTOTRAIN_ORDERS: readonly (readonly AutotrainNumber[])[] = [
  ['bronzeFrom', 'silverFrom'], ['slowBy', 'rushBy'],
  // a fix ends by its clean laps, and its Wait lap comes, before the guard's last lap
  ['fixLaps', 'lapsMax'], ['fixWaitAfter', 'lapsMax'],
];

const clamp = (key: AutotrainNumber, value: number): number => {
  const b = AUTOTRAIN_BOUNDS[key];
  const kept = Math.min(b.max, Math.max(b.min, value));
  return b.unit === 'share' ? kept : Math.round(kept);
};

/**
 * The rules for one player now (rule 18): the teacher's numbers over the live `AUTOTRAIN_RULES` (read at each call, never
 * copied at load), each kept within its bounds; a teacher's number that would put a pair out of order keeps its live value.
 * Every aid is on unless the teacher switched it off.
 */
export function autotrainRulesFor(settings: { autotrain?: AutotrainSettings | undefined } | undefined): AutotrainRules {
  const teacher = settings?.autotrain;
  const numbers = { ...AUTOTRAIN_RULES };
  for (const key of Object.keys(AUTOTRAIN_RULES) as AutotrainNumber[]) {
    const set = teacher?.numbers?.[key];
    if (set !== undefined && Number.isFinite(set)) numbers[key] = clamp(key, set);
  }
  // a pair out of order keeps the live value of the teacher's number that breaks it (the later one when both are set), until none is
  const own = (key: AutotrainNumber) => numbers[key] !== AUTOTRAIN_RULES[key];
  // each round puts one more number back to its live value, and the live values keep every order (`TUNABLE_ORDERS`)
  for (let broken = true, round = 0; broken && round <= AUTOTRAIN_ORDERS.length * 2; round++) {
    broken = false;
    for (const order of AUTOTRAIN_ORDERS) {
      order.forEach((key, i) => {
        const before = order[i - 1];
        if (before === undefined || numbers[key] > numbers[before]) return;
        const revert = own(key) ? key : before;
        numbers[revert] = AUTOTRAIN_RULES[revert];
        broken = true;
      });
    }
  }
  const aids = Object.fromEntries(AUTOTRAIN_AIDS.map((aid) => [aid, teacher?.aids?.[aid] !== false])) as Record<AutotrainAid, boolean>;
  return { ...numbers, aids };
}
