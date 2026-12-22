/**
 * The generator workbench's rules (ft_1_69): pairs drawn for a request with keep-only pins, and the superuser's marks on them
 * as the device keeps them and as each goes to the engine work, one line a mark. Pure: the storage and the post are in `io/`.
 */
import { z } from 'zod';
import { DEFAULT_SWITCHES, matchesPins, switchedContext, type BenchSwitches, type PinName } from './knobs.ts';
import { TEXTURE_KINDS, poolFor, remake, type MadePair, type PoolContext, type PoolRequest, type RemakeChange } from './instantiate.ts';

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
  /** What held the pairs' load (`PoolResult.held`). */
  readonly held: string;
}

/**
 * `request.count` pairs that match every pin (ft_1_69 rule 3): without pins, `poolFor`'s pairs; with pins, ever more drawn
 * (three times the count, then nine, up to `maxDrawn`) and the first that match kept. The same request and pins give the same pairs.
 */
export function benchDraw(request: PoolRequest, pins: Pins, base: PoolContext, maxDrawn = BENCH_RULES.maxDrawn, switches: BenchSwitches = DEFAULT_SWITCHES): BenchDraw {
  const context = switchedContext(base, switches);
  const pinned = Object.values(pins).some((v) => v !== undefined);
  if (!pinned) {
    const result = poolFor(request, context);
    return { pairs: result.pairs, drawn: result.pairs.length, refused: result.refused, held: result.held };
  }
  let ask = Math.min(maxDrawn, request.count * 3);
  for (;;) {
    const result = poolFor({ ...request, count: ask }, context);
    const kept = result.pairs.filter((p) => matchesPins(p.derivation, pins));
    // the repository gave all it could, or enough match, or no more may be drawn
    if (kept.length >= request.count || result.pairs.length < ask || ask >= maxDrawn) {
      return { pairs: kept.slice(0, request.count), drawn: result.pairs.length, refused: result.refused, held: result.held };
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

/** A made pair as a piece folder (ft_1_69 rule 7): the files the book's Drafts read, its id the pair's `benchKey` as a folder name. */
export interface MadeDraft {
  readonly id: string;
  readonly abc: string;
  readonly meta: string;
}

/** A piece folder's id the workbench writes: `made-`, then letters, digits and dashes only. */
export const MADE_DRAFT_ID = /^made-[a-z0-9-]{1,100}$/;

/**
 * The pair's files as a draft piece: the generator's own ABC and meta (status draft, licence CC0, its seed named), with an id
 * that holds its notes' hash, so two pairs a request names alike never share a folder.
 */
export function madeDraft(pair: Pick<MadePair, 'id' | 'abc' | 'meta'>): MadeDraft {
  const id = benchKey(pair).replace('#', '-');
  const meta = { ...(JSON.parse(pair.meta) as Record<string, unknown>), id, title: id, status: 'draft' };
  const abc = pair.abc.split('\n').map((line) => (line.startsWith('T:') ? `T:${id}` : line)).join('\n');
  return { id, abc, meta: `${JSON.stringify(meta, null, 1)}\n` };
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
  /** The context's switches the draw was made with (added with no version step: a reader that does not know it skips it). */
  readonly switches?: BenchSwitches;
  readonly derivation: MadePair['derivation'];
  readonly load: MadePair['load'];
  /** The pair's key fit and surprise (core_21 rule 31; added with no version step). */
  readonly tonal?: MadePair['tonal'];
  /** When it was marked (ISO). */
  readonly at: string;
}

export function markLine(pair: MadePair, request: PoolRequest, pins: Pins, mark: KeptMark | null, at: string, switches?: BenchSwitches): MarkLine {
  return {
    ...(switches ? { switches } : {}),
    schemaVersion: BENCH_MARKS_SCHEMA_VERSION, pairId: pair.id, key: benchKey(pair), abc: pair.abc, mark: mark?.mark ?? null, note: mark ? cleanNote(mark.note) : '',
    request, pins, derivation: pair.derivation, load: pair.load, tonal: pair.tonal, at,
  };
}

/** What a remake changes (ft_1_69 slice 3, core_21 rule 30): the key, one bar's rhythm cell or figure, or the second hand. */
export type RemakeKind = RemakeChange['kind'];
/** Every kind the generator remakes, in the page's order: a kind it gains fails the typecheck here until it is placed. */
const REMAKE_ORDER: Readonly<Record<RemakeKind, number>> = { key: 0, cell: 1, figure: 2, texture: 3, neighbours: 4 };
export const REMAKE_KINDS: readonly RemakeKind[] = (Object.keys(REMAKE_ORDER) as RemakeKind[]).sort((a, b) => REMAKE_ORDER[a] - REMAKE_ORDER[b]);

/** `AX-3 provisional:` the keys a remake offers, by signature: up to six flats or sharps, major and minor. */
export const REMAKE_FIFTHS = 6;

/** A remake that fits: the change, and how far each ladder's demand moved (the remake is held to no level). */
export interface RemakeChoice {
  readonly change: RemakeChange;
  readonly moved: Readonly<Record<string, number>>;
}

/** The remakes of one kind that fit a pair, how many were tried, and the most common reason the rest did not. */
export interface RemakeChoices {
  readonly choices: readonly RemakeChoice[];
  readonly tried: number;
  readonly refused: string | null;
}

/** Every change of one kind the content offers for a pair (on bar `bar` for a cell or a figure), its own left out. */
export function remakeCandidates(pair: MadePair, kind: RemakeKind, bar: number, context: PoolContext): RemakeChange[] {
  const d = pair.derivation;
  switch (kind) {
    case 'key': {
      const keys: RemakeChange[] = [];
      for (const minor of [false, true]) {
        for (let fifths = -REMAKE_FIFTHS; fifths <= REMAKE_FIFTHS; fifths++) {
          if (fifths !== d.signature.fifths || minor !== d.signature.minor) keys.push({ kind: 'key', fifths, minor });
        }
      }
      return keys;
    }
    case 'cell': {
      const own = d.bars[bar]?.cell;
      const cells = [...context.repo.cells, ...(context.repo.handCells ?? [])].filter((c) => `${c.meter.num}/${c.meter.den}` === d.meter && c.id !== own);
      return [...new Set(cells.map((c) => c.id))].map((cell) => ({ kind: 'cell', bar, cell }));
    }
    case 'figure': {
      const own = d.bars[bar]?.figures[0];
      const ids = [...context.repo.figures, ...context.repo.beatFigures, ...(context.repo.styleFigures ?? [])].map((f) => f.id).filter((id) => id.startsWith('fig-') && id !== own);
      return [...new Set(ids)].map((figure) => ({ kind: 'figure', bar, figure }));
    }
    case 'neighbours':
      return [{ kind: 'neighbours' }];
    case 'texture':
      return [null, ...TEXTURE_KINDS].filter((texture) => texture !== d.texture).map((texture) => ({ kind: 'texture', texture }));
  }
}

/** The remakes of one kind that the generator makes for a pair (each tried in full, as a Make would), in the content's order. */
export function remakeChoices(pair: MadePair, kind: RemakeKind, bar: number, context: PoolContext): RemakeChoices {
  const candidates = remakeCandidates(pair, kind, bar, context);
  const choices: RemakeChoice[] = [];
  const reasons = new Map<string, number>();
  for (const change of candidates) {
    const result = remake(pair, change, context);
    if (result.ok) choices.push({ change, moved: result.moved });
    else reasons.set(result.reason, (reasons.get(result.reason) ?? 0) + 1);
  }
  const refused = [...reasons].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { choices, tried: candidates.length, refused };
}

const MAJOR_KEYS = ['Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#'] as const;
const MINOR_KEYS = ['Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#'] as const;

/** A key by its signature as a musician writes it: `G`, `Em` (`REMAKE_FIFTHS` either way). */
export function keyName(fifths: number, minor: boolean): string {
  const name = (minor ? MINOR_KEYS : MAJOR_KEYS)[fifths + REMAKE_FIFTHS];
  return name ? `${name}${minor ? 'm' : ''}` : `${fifths}${minor ? 'm' : ''}`;
}

/** A figure's steps as arrows (`fig-u2-0-d1`: ↑2 0 ↓1); a name that is not steps as it is. */
export function figureSteps(figure: string): string {
  const parts = figure.replace(/^fig-/u, '').split('-');
  if (!parts.every((p) => p === '0' || /^[ud]\d+$/u.test(p))) return figure;
  return parts.map((p) => (p === '0' ? '0' : `${p[0] === 'u' ? '↑' : '↓'}${p.slice(1)}`)).join(' ');
}

/** How far the demand moved, as signed numbers by ladder (`reading +13 hands +3`); nothing moved is an empty string. */
export function movedWords(moved: Readonly<Record<string, number>>, name: (ladder: string) => string = (l) => l): string {
  return Object.entries(moved).map(([ladder, by]) => `${name(ladder)} ${by > 0 ? '+' : ''}${by}`).join(' ');
}
