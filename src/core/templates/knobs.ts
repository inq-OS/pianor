/**
 * The generator's knobs (ft_1_69 rule 2): one for every field of `PoolRequest`, typed against it, so a new field fails the
 * typecheck until its knob is written here and the workbench then offers it with no screen work. Pure.
 */
import { readingBranches, type Ladder } from '../concepts/index.ts';
import { DEFAULT_COMPANY, MADE_BPM, MADE_LADDERS, type Derivation, type PoolContext, type PoolRequest } from './instantiate.ts';
import { STYLES } from './schema.ts';

/** What a knob's choices and ranges are read from. */
export interface KnobContext {
  readonly ladders: readonly Ladder[];
}

/**
 * A knob: a choice among words (`null`, not set, where the field is optional), a whole number in a range, a level on each
 * ladder of the company, or a seed (a word, turned by the screen to a new one).
 */
export type Knob =
  | { readonly kind: 'choice'; choices(context: KnobContext, request: PoolRequest): readonly (string | null)[] }
  | { readonly kind: 'number'; range(context: KnobContext, request: PoolRequest): { readonly min: number; readonly max: number } }
  | { readonly kind: 'levels'; ladders(context: KnobContext, request: PoolRequest): readonly { readonly id: string; readonly min: number; readonly max: number }[] }
  | { readonly kind: 'seed' };

/** The ladders the generator writes pairs for: the reading branches in teaching order, then the others. */
const madeLadders = (context: KnobContext): Ladder[] => MADE_LADDERS.flatMap((kind) => (kind === 'reading' ? readingBranches(context.ladders) : context.ladders.filter((l) => l.kind === kind)));
const levelRange = (ladder: Ladder | undefined) => {
  const levels = (ladder?.levels ?? []).map((l) => l.level);
  return levels.length ? { min: Math.min(...levels), max: Math.max(...levels) } : { min: 0, max: 0 };
};

/** `AX-3 provisional:` how many pairs one Generate may ask (ft_1_69 rule 8). */
export const MAX_BENCH_COUNT = 40;

/** Every field of the request, its knob; the workbench shows them in this order. */
export const REQUEST_KNOBS = {
  ladder: { kind: 'choice', choices: (context) => madeLadders(context).map((l) => l.id) },
  level: { kind: 'number', range: (context, request) => levelRange(context.ladders.find((l) => l.id === request.ladder)) },
  levels: {
    kind: 'levels',
    // the company: a level on every other ladder the pair is held to (the asked ladder is the level knob)
    ladders: (context, request) => madeLadders(context).filter((l) => l.id !== request.ladder).map((l) => ({ id: l.id, ...levelRange(l) })),
  },
  style: { kind: 'choice', choices: () => [null, ...STYLES] },
  count: { kind: 'number', range: () => ({ min: 1, max: MAX_BENCH_COUNT }) },
  seed: { kind: 'seed' },
} as const satisfies { readonly [K in keyof Required<PoolRequest>]: Knob };

export type KnobName = keyof typeof REQUEST_KNOBS;
export const KNOB_NAMES = Object.keys(REQUEST_KNOBS) as KnobName[];

/** A request to start from: the first made ladder's first level, the default company, eight pairs. */
export function firstRequest(context: KnobContext, seed: string): PoolRequest {
  const ladder = madeLadders(context)[0];
  return { ladder: ladder?.id ?? 'reading-c4', level: levelRange(ladder).min, count: 8, seed };
}

/** A company level as the request holds it, or the generator's default company. */
export function companyLevel(request: PoolRequest, ladder: string): number {
  return request.levels?.[ladder] ?? DEFAULT_COMPANY[ladder] ?? 0;
}

/** The value of a knob as the screen writes it; a levels knob writes its ladders' levels in a row. */
export function knobValue(request: PoolRequest, name: KnobName, context: KnobContext): string {
  const knob: Knob = REQUEST_KNOBS[name];
  if (knob.kind === 'levels') return knob.ladders(context, request).map((l) => String(companyLevel(request, l.id))).join(' ');
  const value = request[name];
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '-';
}

const clampTo = (value: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, value));

/**
 * The request with one knob turned by `by` (a choice moves to the next or previous word, round; a number by `by` within its
 * range). `ladder` names the company ladder a levels knob turns. A new asked ladder starts at its first level.
 */
export function turnKnob(request: PoolRequest, name: KnobName, by: number, context: KnobContext, ladder?: string): PoolRequest {
  const knob: Knob = REQUEST_KNOBS[name];
  switch (knob.kind) {
    case 'choice': {
      const choices = knob.choices(context, request);
      if (choices.length === 0) return request;
      const at = choices.indexOf((request[name] as string | undefined) ?? null);
      const next = choices[(((at + by) % choices.length) + choices.length) % choices.length] ?? null;
      const rest = Object.fromEntries(Object.entries(request).filter(([k]) => k !== name));
      const turned = (next === null ? rest : { ...rest, [name]: next }) as unknown as PoolRequest;
      return name === 'ladder' ? { ...turned, level: levelRange(context.ladders.find((l) => l.id === next)).min } : turned;
    }
    case 'number': {
      const value = request[name] as number;
      return { ...request, [name]: clampTo(value + by, knob.range(context, request)) };
    }
    case 'levels': {
      const company = knob.ladders(context, request).find((l) => l.id === ladder);
      if (!company) return request;
      return { ...request, levels: { ...request.levels, [company.id]: clampTo(companyLevel(request, company.id) + by, company) } };
    }
    case 'seed':
      return request;
  }
}

/**
 * The switches of the draw's context the bench offers (ft_1_69 rule 2): a yes or no of `PoolContext`, or whether a part of
 * the context is given. `selfBand` off shows the raw spread of load a level draws; `tonal` off draws without the books'
 * tonal model (core_21 rule 31), so no pair is refused for its key fit or surprise. A new switch joins by its name here.
 */
export type BenchSwitches = Required<Pick<PoolContext, 'selfBand'>> & {
  readonly tonal: boolean;
  /** The one signature every pair is written in, by its fifths (`PoolContext.keys`), or null for the generator's own keys. */
  readonly key: number | null;
  /** The tempo written, in quarters a minute (`PoolContext.bpm`). */
  readonly bpm: number;
};
export const SWITCH_NAMES = ['selfBand', 'tonal'] as const satisfies readonly (keyof BenchSwitches)[];
export type SwitchName = (typeof SWITCH_NAMES)[number];
/** The generator's own defaults (the tools draw with the books' tonal model). */
export const DEFAULT_SWITCHES: BenchSwitches = { selfBand: true, tonal: true, key: null, bpm: MADE_BPM };
/** `AX-3 provisional:` the tempos the bench offers, in quarters a minute. */
export const BENCH_BPM = { min: 40, max: 160 } as const;
/** The signatures the bench offers for `key`, by fifths: six flats to six sharps. */
export const BENCH_KEY_FIFTHS = 6;

/** A context knob turned by `by`: the key round through the flats, any (null), C and the sharps, so any is one press from C; the tempo within `BENCH_BPM`. */
export function turnContextKnob(switches: BenchSwitches, name: 'key' | 'bpm', by: number): BenchSwitches {
  if (name === 'bpm') return { ...switches, bpm: Math.max(BENCH_BPM.min, Math.min(BENCH_BPM.max, switches.bpm + by)) };
  const keys: (number | null)[] = [];
  for (let f = -BENCH_KEY_FIFTHS; f <= BENCH_KEY_FIFTHS; f++) keys.push(...(f === 0 ? [null, 0] : [f]));
  const at = keys.indexOf(switches.key);
  return { ...switches, key: keys[(((at + by) % keys.length) + keys.length) % keys.length] ?? null };
}

/** The context a draw or a remake runs in with the bench's switches: the tonal model left out where it is off. */
export function switchedContext(base: PoolContext, switches: BenchSwitches): PoolContext {
  const context: PoolContext = { ...base, selfBand: switches.selfBand, bpm: switches.bpm, ...(switches.key === null ? {} : { keys: [switches.key] }) };
  if (switches.tonal) return context;
  return Object.fromEntries(Object.entries(context).filter(([key]) => key !== 'tonal')) as unknown as PoolContext;
}

/** The fields of a made pair's derivation that hold one word: what the bench may pin (ft_1_69 rule 3). */
export type PinName = { [K in keyof Derivation]-?: Derivation[K] extends string | null | undefined ? K : never }[keyof Derivation];

/** The pinnable fields a pair has, in the derivation's order; `seed` is left out (every pair has its own). */
export function pinNames(derivations: readonly Derivation[]): PinName[] {
  const names = new Set<string>();
  for (const d of derivations) {
    for (const [key, value] of Object.entries(d)) if (key !== 'seed' && (typeof value === 'string' || value === null)) names.add(key);
  }
  return [...names] as PinName[];
}

/** What a pin reads: a field's word, `-` for none. */
export const pinWord = (derivation: Derivation, name: PinName): string => {
  const value = derivation[name];
  return typeof value === 'string' ? value : '-';
};

/** The values seen for a pin, sorted; with the pinned value kept even when the last draws did not show it. */
export function pinChoices(derivations: readonly Derivation[], name: PinName, pinned?: string): string[] {
  const seen = new Set(derivations.map((d) => pinWord(d, name)));
  if (pinned !== undefined) seen.add(pinned);
  return [...seen].sort();
}

/** The pins a pair matches: every pinned field holds the pinned word. */
export function matchesPins(derivation: Derivation, pins: Readonly<Partial<Record<PinName, string>>>): boolean {
  return Object.entries(pins).every(([name, word]) => word === undefined || pinWord(derivation, name as PinName) === word);
}
