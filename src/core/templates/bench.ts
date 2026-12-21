/**
 * The generator workbench's rules (ft_1_69): pairs drawn for a request with keep-only pins, and the superuser's marks on them
 * as the device keeps them and as each goes to the engine work, one line a mark. Pure: the storage and the post are in `io/`.
 */
import { z } from 'zod';
import { matchesPins, type PinName } from './knobs.ts';
import { poolFor, type MadePair, type PoolContext, type PoolRequest } from './instantiate.ts';

/** `AX-3 provisional:` the workbench's numbers (ft_1_69 rule 8). */
export const BENCH_RULES = {
  /** Pairs a Generate asks when nothing else is set. */
  count: 8,
  /** Draws a Generate with pins may try before it keeps fewer than asked. */
  maxDrawn: 200,
  /** Letters in a mark's note. */
  noteLength: 120,
};

export type Pins = Readonly<Partial<Record<PinName, string>>>;

export interface BenchDraw {
  readonly pairs: readonly MadePair[];
  /** How many pairs were made to find them: the count asked without pins. */
  readonly drawn: number;
  readonly refused: readonly { reason: string; count: number }[];
}

/**
 * `request.count` pairs that match every pin (ft_1_69 rule 3): without pins, `poolFor`'s pairs; with pins, ever more drawn
 * (three times the count, then nine, up to `maxDrawn`) and the first that match kept. The same request and pins give the same pairs.
 */
export function benchDraw(request: PoolRequest, pins: Pins, context: PoolContext, maxDrawn = BENCH_RULES.maxDrawn): BenchDraw {
  const pinned = Object.values(pins).some((v) => v !== undefined);
  if (!pinned) {
    const result = poolFor(request, context);
    return { pairs: result.pairs, drawn: result.pairs.length, refused: result.refused };
  }
  let ask = Math.min(maxDrawn, request.count * 3);
  for (;;) {
    const result = poolFor({ ...request, count: ask }, context);
    const kept = result.pairs.filter((p) => matchesPins(p.derivation, pins));
    // the repository gave all it could, or enough match, or no more may be drawn
    if (kept.length >= request.count || result.pairs.length < ask || ask >= maxDrawn) {
      return { pairs: kept.slice(0, request.count), drawn: result.pairs.length, refused: result.refused };
    }
    ask = Math.min(maxDrawn, ask * 3);
  }
}

export const BENCH_MARKS = ['fine', 'weak', 'refuse'] as const;
export type BenchMark = (typeof BENCH_MARKS)[number];

/** Version of the stored marks and of a mark's line; a change needs a migration step here. */
export const BENCH_MARKS_SCHEMA_VERSION = 1;
/** The key the device keeps the marks under: not under `pianor/`, so no profile carries them. */
export const BENCH_MARKS_KEY = 'pianor-admin/generator-marks';

/** A pair's mark on this device: what the list shows again when the pair is drawn again. */
export interface KeptMark {
  readonly mark: BenchMark;
  readonly note: string;
}

export interface BenchMarks {
  readonly schemaVersion: typeof BENCH_MARKS_SCHEMA_VERSION;
  readonly marks: Readonly<Record<string, KeptMark>>;
}

export const EMPTY_BENCH_MARKS: BenchMarks = { schemaVersion: BENCH_MARKS_SCHEMA_VERSION, marks: {} };

const keptMarkSchema = z.object({ mark: z.enum(BENCH_MARKS), note: z.string().max(BENCH_RULES.noteLength) });
const storedMarks = z.object({ schemaVersion: z.literal(BENCH_MARKS_SCHEMA_VERSION), marks: z.record(z.string().min(1), keptMarkSchema) });

/** Reads the stored marks; a missing, broken or unknown-version record is none. */
export function parseBenchMarks(text: string | null): BenchMarks {
  if (text === null) return EMPTY_BENCH_MARKS;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return EMPTY_BENCH_MARKS;
  }
  const parsed = storedMarks.safeParse(value);
  return parsed.success ? { schemaVersion: BENCH_MARKS_SCHEMA_VERSION, marks: parsed.data.marks } : EMPTY_BENCH_MARKS;
}

export function serializeBenchMarks(record: BenchMarks): string {
  return JSON.stringify({ schemaVersion: BENCH_MARKS_SCHEMA_VERSION, marks: record.marks });
}

/**
 * A pair's key on the bench: its id and a hash of its notes, since two requests that differ only in the company or the style
 * give the same id to different pairs.
 */
export function benchKey(pair: Pick<MadePair, 'id' | 'abc'>): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < pair.abc.length; i++) hash = Math.imul(hash ^ pair.abc.charCodeAt(i), 0x01000193);
  return `${pair.id}#${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/** A note as it is kept: one line, trimmed, at most `noteLength` letters. */
export const cleanNote = (note: string): string => note.replace(/\s+/g, ' ').trim().slice(0, BENCH_RULES.noteLength);

/** The marks with one pair's mark set, or taken off (`null`), by its `benchKey`. */
export function withMark(record: BenchMarks, key: string, mark: KeptMark | null): BenchMarks {
  const rest = Object.fromEntries(Object.entries(record.marks).filter(([k]) => k !== key));
  return { schemaVersion: BENCH_MARKS_SCHEMA_VERSION, marks: mark === null ? rest : { ...rest, [key]: { mark: mark.mark, note: cleanNote(mark.note) } } };
}

/**
 * One mark as the engine work reads it (ft_1_69 rule 6): the pair's notes, the request and pins that made it and its
 * derivation, so it can be read without the game and made again. `mark` null is a mark taken off.
 */
export interface MarkLine {
  readonly schemaVersion: typeof BENCH_MARKS_SCHEMA_VERSION;
  readonly pairId: string;
  /** `benchKey`: the pair's id and its notes' hash, what the device keeps its mark under. */
  readonly key: string;
  readonly abc: string;
  readonly mark: BenchMark | null;
  readonly note: string;
  readonly request: PoolRequest;
  readonly pins: Pins;
  readonly derivation: MadePair['derivation'];
  readonly load: MadePair['load'];
  /** When it was marked (ISO). */
  readonly at: string;
}

export function markLine(pair: MadePair, request: PoolRequest, pins: Pins, mark: KeptMark | null, at: string): MarkLine {
  return {
    schemaVersion: BENCH_MARKS_SCHEMA_VERSION, pairId: pair.id, key: benchKey(pair), abc: pair.abc, mark: mark?.mark ?? null, note: mark ? cleanNote(mark.note) : '',
    request, pins, derivation: pair.derivation, load: pair.load, at,
  };
}
