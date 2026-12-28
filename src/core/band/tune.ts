/**
 * A tune of the student's band (ft_1_83): one file with the four jobs of a band, each written at two levels, which is cut into
 * one-hand pieces, a piece for each part. So a part is read, learned, judged and paid as any piece is. Pure.
 */
import { z } from 'zod';
import { pieceMetaSchema, pieceTitlesSchema, type PieceMeta } from '../chart/schema.ts';
import { strings } from '../text/strings.ts';
import { stringsEt } from '../text/strings.et.ts';

/** What there is to do in a band (ft_1_83 rule 2), from the highest to the lowest. */
export const JOBS = ['tune', 'second', 'chords', 'bass'] as const;
export type Job = (typeof JOBS)[number];

/** A part as its voice is called in a tune's file: `bass`, the first part of the job, and `bass-full`, the one it grows into. */
export type PartId = Job | `${Job}-full`;
export const PARTS: readonly PartId[] = JOBS.flatMap((job): PartId[] => [job, `${job}-full`]);
export const jobOf = (part: PartId): Job => part.replace(/-full$/, '') as Job;

/** The two parts one student plays together, a hand for each (ft_1_83 rule 7, step 5): the tune over its chords, plain or fuller. */
export const BOTH = { both: ['tune', 'chords'], 'both-full': ['tune-full', 'chords-full'] } as const satisfies Readonly<Record<string, readonly [PartId, PartId]>>;
export type BothId = keyof typeof BOTH;
export const BOTHS = Object.keys(BOTH) as BothId[];

/** The hand that plays a job, and the keys its part keeps to: the bass never crosses the chords, and the tune has the room over both. */
export const JOB_PLACE: Readonly<Record<Job, { readonly hand: 'RH' | 'LH'; readonly low: number; readonly high: number }>> = {
  tune: { hand: 'RH', low: 60, high: 84 },
  second: { hand: 'RH', low: 55, high: 79 },
  chords: { hand: 'LH', low: 48, high: 64 },
  bass: { hand: 'LH', low: 36, high: 55 },
};

/** `AX-3 provisional:` what a tune is for, in a listener's words: work at `sea`, a `dance`, a `quiet` evening, a `feast`. A host asks for one of them (ft_1_83, "Events"). */
export const TUNE_KINDS = ['sea', 'dance', 'quiet', 'feast'] as const;
export type TuneKind = (typeof TUNE_KINDS)[number];

export const bandTuneMetaSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: pieceMetaSchema.shape.id,
  title: z.string().min(1),
  titles: pieceTitlesSchema.optional(),
  composer: z.string().min(1).optional(),
  status: pieceMetaSchema.shape.status,
  /** The level each part is linted against, a piece's `level`. */
  levels: z.record(z.enum(PARTS as [PartId, ...PartId[]]), z.int().positive()),
  phrases: pieceMetaSchema.shape.phrases,
  /** The chords every part fits, bar by bar, as a piece's `chords`. */
  chords: z.string().min(1),
  kind: z.enum(TUNE_KINDS),
  styles: z.array(z.string()).min(1),
  source: z.string().min(1),
  license: z.string().min(1),
});
export type BandTuneMeta = z.infer<typeof bandTuneMetaSchema>;

/** The piece a part is, or two of them with both hands. */
export const partPieceId = (tune: string, part: PartId | BothId): string => `${tune}-${part}`;

/** The ABC of `parts` alone: the header without its title and their voices, every other line left empty so an error keeps its line. */
export function partAbc(abc: string, ...parts: readonly PartId[]): string {
  const wanted = new Set<string>(parts);
  let voice: string | null = null;
  return abc.split('\n').map((line) => {
    const field = /^\s*V:\s*(\S+)(.*)$/.exec(line);
    if (field) {
      voice = field[1]!;
      return wanted.has(voice) ? `V:${JOB_PLACE[jobOf(voice as PartId)].hand}${field[2]}` : '';
    }
    if (/^\s*T:/.test(line)) return '';
    // before the first voice stands the header, which every part shares
    return voice === null || wanted.has(voice) ? line : '';
  }).join('\n');
}

/** A part as the two texts of a piece (`checkPiece`). */
export interface PartPiece {
  readonly part: PartId;
  readonly id: string;
  readonly abc: string;
  readonly meta: string;
}

/** The meta file of a piece cut from a tune. */
function pieceMeta(meta: BandTuneMeta, id: string, job: Job | 'both', level: number, hands: ('RH' | 'LH')[]): string {
  const piece: Omit<z.input<typeof pieceMetaSchema>, 'schemaVersion'> = {
    id, title: `${meta.title}: ${strings[`band.job.${job}`]}`,
    ...(meta.titles?.et === undefined ? {} : { titles: { et: `${meta.titles.et}: ${stringsEt[`band.job.${job}`]}` } }),
    ...(meta.composer === undefined ? {} : { composer: meta.composer }),
    level, status: meta.status, hands,
    // a part alone asks no question of an exchange
    phrases: meta.phrases, pairs: [], chords: meta.chords, styles: meta.styles, tags: ['band', meta.kind],
    source: meta.source, license: meta.license, generator: { kind: 'band' },
  };
  return JSON.stringify(piece);
}

/** Every part of a tune as a piece of its own. */
export function partPieces(meta: BandTuneMeta, abc: string): PartPiece[] {
  return PARTS.map((part) => {
    const job = jobOf(part), id = partPieceId(meta.id, part);
    return { part, id, abc: partAbc(abc, part), meta: pieceMeta(meta, id, job, meta.levels[part], [JOB_PLACE[job].hand]) };
  });
}

/** The tune and its chords as one piece for both hands, held to `level`. */
export function bothPiece(meta: BandTuneMeta, abc: string, both: BothId, level: number): Omit<PartPiece, 'part'> {
  const id = partPieceId(meta.id, both);
  return { id, abc: partAbc(abc, ...BOTH[both]), meta: pieceMeta(meta, id, 'both', level, ['RH', 'LH']) };
}

/** Whether a piece is a part of a band's tune. */
export const isBandPart = (meta: Pick<PieceMeta, 'generator'>): boolean => (meta as Partial<typeof meta>).generator?.kind === 'band';

/** What kind of tune a part with these tags belongs to; null where they name none. */
export const kindIn = (tags: readonly string[] | undefined): TuneKind | null => TUNE_KINDS.find((kind) => tags?.includes(kind)) ?? null;
