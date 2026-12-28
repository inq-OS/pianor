/** What a tunable of the System config page is (ft_1_63), and how a rules object lists its own; the list itself is `tunables.ts`. */

export type TunableUnit = 'ms' | 'note' | 'velocity' | 'degrees' | 'share' | 'factor' | 'count' | 'percent' | 'points' | 'bars' | 'beats' | 's' | 'min' | 'days' | 'xp' | 'levels' | 'bpm' | 'metres' | 'Hz';

export interface Tunable {
  /** Stable id, kept in the saved record: `<group>.<object>.<field>`. Never renamed without a migration. */
  readonly id: string;
  /** The page's section. */
  readonly group: TunableGroup;
  /** The feature (or core id) whose rule it is. */
  readonly feature: string;
  /** What it does, one line (the page is English only, like the timing lab). */
  readonly note: string;
  readonly unit: TunableUnit;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** Where the value lives: the rules object and its field. */
  readonly holder: object;
  readonly key: string;
  /** The code's name of the holder, shown beside the value. */
  readonly source: string;
  /**
   * Read-only parameters shown beside it for context (names of constants the sweep finds, `parameters.ts`): what the value
   * works together with, so a change is made knowing them.
   */
  readonly context: readonly string[];
  /** A measurement the page shows beside it: the timing lab's proposed delay, or the velocities seen on the keyboard. */
  readonly measured?: TunableMeasure;
}

/**
 * What a page can measure for a tunable: the timing lab's delay results (against the speakers' click, or the keyboard's own), the velocities the attached keyboard sent, or the
 * spread of each player's own Notes runs (the Pulse bands are set against it, ft_1_64).
 */
export type TunableMeasure = 'delay' | 'keyboardDelay' | 'velocity' | 'notesSpread';

export const TUNABLE_GROUPS = ['input', 'tempo', 'touch', 'playback', 'learn', 'trainers', 'pay', 'levels', 'young', 'book', 'exchange', 'island'] as const;
export type TunableGroup = (typeof TUNABLE_GROUPS)[number];

export type Spec = Omit<Tunable, 'id' | 'holder' | 'key' | 'source' | 'group' | 'context' | 'measured'>;

/** What a rules object's fields are shown with: related read-only constants, and a measurement. */
export interface Aux {
  context?: readonly string[];
  measured?: TunableMeasure;
}

/** The tunables of one rules object: a spec for each field that may be changed; its other fields are shown read-only by the sweep. */
export function fieldsOf<T extends object>(group: TunableGroup, source: string, prefix: string, holder: T, specs: { [K in keyof T]?: Spec }, aux: Aux = {}): Tunable[] {
  return (Object.keys(specs) as (keyof T & string)[]).map((key) => ({
    ...specs[key]!, id: `${group}.${prefix}.${key}`, group, holder, key, source: `${source}.${key}`, context: aux.context ?? [], ...(aux.measured ? { measured: aux.measured } : {}),
  }));
}
